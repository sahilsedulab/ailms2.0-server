import { Request, Response } from 'express';
import { ChallengeRepository } from '../repositories/ChallengeRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { FollowRepository } from '../repositories/FollowRepository';
import { ActivityService } from '../services/ActivityService';
import { getUserFromToken } from '../middlewares/rbac';
import { UserRepository } from '../repositories/UserRepository';
import { ChallengeStatus } from '../entities/Challenge';
import AchievementTriggers from '../utils/achievementTriggers';
import logger from '../utils/logger';
import { AiQuestionService } from '../services/AiQuestionService';
import { param } from '../utils/param';

// Fisher-Yates Shuffle Algorithm
const shuffleArray = <T>(array: T[]): T[] => {
    const newArray = [...array]; // Create a copy to avoid mutating original immediately
    for (let i = newArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
    }
    return newArray;
};

export class ChallengeController {
    private challengeRepo = new ChallengeRepository();
    private studentRepo = new StudentProfileRepository();
    private followRepo = new FollowRepository();
    private userRepo = new UserRepository();
    private activityService = new ActivityService();
    private aiQuestionService = new AiQuestionService();

    /**
     * POST /api/challenges/create
     */
    public createChallenge = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const { opponentId, subject, topic } = req.body;

            // 1. Validate User
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(404).json({ success: false, message: 'User not found' });
            
            const challenger = await this.studentRepo.findByUserId(user.id);
            if (!challenger) return res.status(404).json({ success: false, message: 'Student profile not found' });

            // 2. Validate Mutual Follow
            const isMutual = await this.followRepo.areMutualFollowers(challenger.id, opponentId);
            if (!isMutual) {
                return res.status(403).json({ success: false, message: 'You can only challenge mutual followers.' });
            }

            // 3. Create Pending Challenge in DB
            const challenge = await this.challengeRepo.createChallenge({
                challengerId: challenger.id,
                opponentId: opponentId,
                subject,
                topic,
                status: ChallengeStatus.PENDING
            });

            // 4. Call AI to generate Questions
            const userType = user.role === 'faculty' ? 'FACULTY' : 'STUDENT';
            const questionsData = await this.aiQuestionService.generateChallengeQuestions(subject, topic, user.id, userType);
            
            // 5. Save Questions linked to Challenge
            const formattedQuestions = questionsData.map((q, index) => {
                // Ensure options is an array before shuffling
                const optionsArray = Array.isArray(q.options) ? q.options : [];
                
                // Shuffle the options array so the correct answer isn't always at index 0
                const shuffledOptions = shuffleArray(optionsArray);

                return {
                    challengeId: challenge.id,
                    questionText: q.questionText,
                    options: shuffledOptions, // Save the shuffled version
                    correctAnswer: q.correctAnswer,
                    explanation: q.explanation,
                    orderIndex: index + 1
                };
            });

            await this.challengeRepo.saveQuestions(formattedQuestions);

            // Trigger achievement for challenge creation
            try {
                await AchievementTriggers.triggerChallengeCreated(user.id, challenge.id, {
                    subject,
                    topic,
                    opponentId
                });
                
                logger.info('Challenge creation achievement trigger completed', {
                    userId: user.id,
                    challengeId: challenge.id,
                    subject,
                    topic
                });
            } catch (achievementError) {
                // Log achievement error but don't fail the challenge creation
                logger.error('Error triggering challenge creation achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    userId: user.id,
                    challengeId: challenge.id
                });
            }

            // 6. Return the Game Data
            const questionsForFrontend = formattedQuestions.map(q => ({
                question: q.questionText,
                options: q.options,
                correctAnswer: q.options.indexOf(q.correctAnswer), 
                explanation: q.explanation
            }));

            return res.status(201).json({
                success: true,
                message: 'Challenge created',
                data: {
                    challengeId: challenge.id,
                    questions: questionsForFrontend
                }
            });

        } catch (error) {
            logger.error('Error creating challenge:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }

    /**
     * GET /api/challenges/:id
     * Fetch questions to play
     */
    public getChallenge = async (req: Request, res: Response): Promise<Response> => {
        try {
            const id = param(req.params.id);
            const challenge = await this.challengeRepo.findById(id);

            if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found' });

            // Convert questions for frontend
            const questionsForFrontend = challenge.questions.map(q => ({
                question: q.questionText,
                options: q.options,
                correctAnswer: q.options.indexOf(q.correctAnswer), // Convert string to index
                explanation: q.explanation
            }));

            return res.status(200).json({
                success: true,
                data: {
                    id: challenge.id,
                    challengerId: challenge.challengerId,
                    opponentId: challenge.opponentId,
                    subject: challenge.subject,
                    topic: challenge.topic,
                    status: challenge.status,
                    winnerId: challenge.winnerId,
                    questions: questionsForFrontend,
                    createdAt: challenge.createdAt
                }
            });
        } catch (error) {
            logger.error('Error fetching challenge:', error);
            return res.status(500).json({ success: false, message: 'Error fetching challenge' });
        }
    }

    /**
     * POST /api/challenges/submit
     * Body: { challengeId, score, timeTaken }
     */
    public submitAttempt = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const { challengeId, score, timeTaken } = req.body;

            // 1. Identify Student
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if(!user) return res.status(401).json({ success: false, message: 'Unauthorized'});
            const student = await this.studentRepo.findByUserId(user.id);
            if(!student) return res.status(404).json({ success: false, message: 'Profile not found'});

            // 2. Validate Challenge
            const challenge = await this.challengeRepo.findById(challengeId);
            if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found' });

            // 3. Check if already played
            const hasPlayed = await this.challengeRepo.hasUserPlayed(challengeId, student.id);
            if (hasPlayed) {
                return res.status(400).json({ success: false, message: 'You have already submitted this challenge' });
            }

            // 4. Save Score
            const myAttempt = await this.challengeRepo.createAttempt({
                challengeId,
                studentId: student.id,
                score,
                timeTaken
            });

            // --- GAME LOGIC ---

            // Check if I am the Challenger (Player A) or Opponent (Player B)
            const isChallenger = student.id === challenge.challengerId;
            
            if (isChallenger) {
                // If I am the challenger and I just finished, we notify the opponent to come play.
                await this.activityService.createChallengeReceivedActivity(
                    student.id,
                    challenge.opponentId,
                    challenge.id,
                    challenge.subject
                );
                return res.status(200).json({ 
                    success: true,
                    message: 'Score submitted. Notification sent to opponent.', 
                    data: {
                        status: 'WAITING_OPPONENT'
                    }
                });
            } else {
                // If I am the opponent, implies the challenger *might* have played (or we check strictly)
                // Let's check if the OTHER person has played
                const opponentAttempt = challenge.attempts.find(a => a.studentId !== student.id);

                if (!opponentAttempt) {
                    // Rare case: Opponent plays before Challenger? 
                    // Usually we handle this by status, but for now just save.
                    return res.status(200).json({ 
                        success: true,
                        message: 'Score submitted. Waiting for challenger.',
                        data: {
                            status: 'WAITING_OPPONENT'
                        }
                    });
                }

                // --- BOTH HAVE PLAYED: CALCULATE WINNER ---
                let winnerId: string | null = null;
                let isTie = false;

                if (myAttempt.score > opponentAttempt.score) {
                    winnerId = myAttempt.studentId;
                } else if (opponentAttempt.score > myAttempt.score) {
                    winnerId = opponentAttempt.studentId;
                } else {
                    // Tie on score? Check time
                    if (myAttempt.timeTaken < opponentAttempt.timeTaken) {
                        winnerId = myAttempt.studentId;
                    } else if (opponentAttempt.timeTaken < myAttempt.timeTaken) {
                        winnerId = opponentAttempt.studentId;
                    } else {
                        isTie = true;
                    }
                }

                // Update Challenge Status
                await this.challengeRepo.completeChallenge(challenge.id, winnerId);

                // Send Result Activities
                if (isTie) {
                    await this.activityService.createChallengeResultActivity(challenge.challengerId, challenge.opponentId, challenge.id, true);
                } else if (winnerId) {
                    const loserId = winnerId === challenge.challengerId ? challenge.opponentId : challenge.challengerId;
                    await this.activityService.createChallengeResultActivity(winnerId, loserId, challenge.id, false);
                    
                    // Trigger achievement for challenge won
                    try {
                        const winnerProfile = await this.studentRepo.findById(winnerId);
                        if (winnerProfile) {
                            const winnerUser = await this.userRepo.findById(winnerProfile.userId);
                            if (winnerUser) {
                                await AchievementTriggers.triggerChallengeWon(winnerUser.id, challenge.id, {
                                    score: winnerId === myAttempt.studentId ? myAttempt.score : opponentAttempt.score,
                                    opponentScore: winnerId === myAttempt.studentId ? opponentAttempt.score : myAttempt.score,
                                    subject: challenge.subject,
                                    topic: challenge.topic
                                });
                            }
                        }
                        
                        logger.info('Challenge won achievement trigger completed', {
                            winnerId,
                            challengeId: challenge.id
                        });
                    } catch (achievementError) {
                        // Log achievement error but don't fail the completion
                        logger.error('Error triggering challenge won achievement:', {
                            error: achievementError instanceof Error ? achievementError.message : achievementError,
                            winnerId,
                            challengeId: challenge.id
                        });
                    }
                }

                return res.status(200).json({ 
                    success: true,
                    message: 'Challenge completed', 
                    data: {
                        status: 'COMPLETED',
                        result: {
                            winnerId: winnerId === student.id ? student.id : (winnerId === challenge.challengerId ? challenge.challengerId : challenge.opponentId),
                            myScore: myAttempt.score,
                            opponentScore: opponentAttempt.score
                        }
                    }
                });
            }

        } catch (error) {
            logger.error('Error submitting challenge:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }

    public getMyStats = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(404).json({ success: false, message: 'User not found' });
            
            const student = await this.studentRepo.findByUserId(user.id);
            if (!student) return res.status(404).json({ success: false, message: 'Student profile not found' });

            const stats = await this.challengeRepo.getUserStats(student.id);

            // Calculate additional stats for frontend
            const totalChallenges = stats.totalGames;
            const losses = totalChallenges - stats.wins;
            const draws = 0; // You can calculate this if you track draws separately
            const winRateNum = totalChallenges > 0 ? (stats.wins / totalChallenges) * 100 : 0;

            return res.status(200).json({
                success: true,
                data: {
                    totalWins: stats.wins,
                    totalLosses: losses,
                    totalDraws: draws,
                    winRate: parseFloat(winRateNum.toFixed(1)),
                    totalScore: stats.totalScore,
                    totalChallenges: totalChallenges
                }
            });
        } catch (error) {
            logger.error('Error fetching stats:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }

    /**
     * GET /api/challenges/pending
     * Get all pending challenges where I am the opponent
     */
    public getPendingChallenges = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
            
            const student = await this.studentRepo.findByUserId(user.id);
            if (!student) return res.status(404).json({ success: false, message: 'Student profile not found' });

            const pendingChallenges = await this.challengeRepo.getPendingChallengesForUser(student.id);

            // Format for frontend
            const formatted = pendingChallenges.map(c => ({
                id: c.id,
                challengerId: c.challengerId,
                challengerName: c.challenger.username || (c.challenger.user as any)?.fullname || 'Student',
                challengerAvatar: c.challenger.profilePicture,
                subject: c.subject,
                topic: c.topic,
                createdAt: c.createdAt,
                hasOpponentPlayed: c.attempts.some(a => a.studentId === student.id)
            }));

            return res.status(200).json({
                success: true,
                data: formatted
            });
        } catch (error) {
            logger.error('Error fetching pending challenges:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }

    /**
     * POST /api/challenges/:id/accept
     * Accept a challenge and start playing
     */
    public acceptChallenge = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
            
            const student = await this.studentRepo.findByUserId(user.id);
            if (!student) return res.status(404).json({ success: false, message: 'Student profile not found' });

            const challenge = await this.challengeRepo.findById(id);
            if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found' });

            // Verify this user is the opponent
            if (challenge.opponentId !== student.id) {
                return res.status(403).json({ success: false, message: 'You are not the opponent of this challenge' });
            }

            // Check if already played
            const hasPlayed = await this.challengeRepo.hasUserPlayed(id, student.id);
            if (hasPlayed) {
                return res.status(400).json({ success: false, message: 'You have already played this challenge' });
            }

            // Return questions for the opponent to play
            const questionsForFrontend = challenge.questions.map(q => ({
                question: q.questionText,
                options: q.options,
                correctAnswer: q.options.indexOf(q.correctAnswer),
                explanation: q.explanation
            }));

            // Trigger achievement for challenge accepted
            try {
                const challengerProfile = await this.studentRepo.findById(challenge.challengerId);
                if (challengerProfile) {
                    const challengerUser = await this.userRepo.findById(challengerProfile.userId);
                    if (challengerUser) {
                        await AchievementTriggers.triggerChallengeAccepted(challengerUser.id, challenge.id, user.id);
                    }
                }
                
                logger.info('Challenge accepted achievement trigger completed', {
                    accepterId: user.id,
                    challengeId: challenge.id,
                    challengerId: challenge.challengerId
                });
            } catch (achievementError) {
                // Log achievement error but don't fail the acceptance
                logger.error('Error triggering challenge accepted achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    userId: user.id,
                    challengeId: challenge.id
                });
            }

            return res.status(200).json({
                success: true,
                data: {
                    challengeId: challenge.id,
                    questions: questionsForFrontend,
                    subject: challenge.subject,
                    topic: challenge.topic
                }
            });
        } catch (error) {
            logger.error('Error accepting challenge:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }

    /**
     * POST /api/challenges/:id/reject
     * Reject a challenge
     */
    public rejectChallenge = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
            
            const student = await this.studentRepo.findByUserId(user.id);
            if (!student) return res.status(404).json({ success: false, message: 'Student profile not found' });

            const challenge = await this.challengeRepo.findById(id);
            if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found' });

            // Verify this user is the opponent
            if (challenge.opponentId !== student.id) {
                return res.status(403).json({ success: false, message: 'You are not the opponent of this challenge' });
            }

            // Update challenge status to declined
            await this.challengeRepo.completeChallenge(id, null, ChallengeStatus.DECLINED);

            // Notify challenger that challenge was declined
            await this.activityService.createChallengeDeclinedActivity(
                student.id,
                challenge.challengerId,
                challenge.id,
                challenge.subject
            );

            return res.status(200).json({
                success: true,
                message: 'Challenge rejected'
            });
        } catch (error) {
            logger.error('Error rejecting challenge:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }

    /**
     * GET /api/challenges/history/:targetProfileId
     * Fetch challenge history between Me and Target User
     */
    public getHeadToHeadHistory = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const targetProfileId = param(req.params.targetProfileId);

            // 1. Get My Profile ID
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
            
            const myProfile = await this.studentRepo.findByUserId(user.id);
            if (!myProfile) return res.status(404).json({ success: false, message: 'My profile not found' });

            // 2. Validate Target Profile
            const targetProfile = await this.studentRepo.findById(targetProfileId);
            if (!targetProfile) return res.status(404).json({ success: false, message: 'Target profile not found' });

            // 3. Fetch History
            const challenges = await this.challengeRepo.getHeadToHeadHistory(myProfile.id, targetProfileId);

            // 4. Format Response for UI
            const formattedHistory = challenges.map(c => {
                const myAttempt = c.attempts.find(a => a.studentId === myProfile.id);
                const theirAttempt = c.attempts.find(a => a.studentId === targetProfileId);

                let resultStatus = 'PENDING';
                if (c.status === 'completed') {
                    if (c.winnerId === myProfile.id) resultStatus = 'VICTORY';
                    else if (c.winnerId === targetProfileId) resultStatus = 'DEFEAT';
                    else resultStatus = 'DRAW';
                } else if (c.status === 'expired') {
                    resultStatus = 'EXPIRED';
                }

                // Determine who is challenger and who is opponent
                const iAmChallenger = c.challengerId === myProfile.id;
                const challengerScore = iAmChallenger 
                    ? (myAttempt ? myAttempt.score : 0)
                    : (theirAttempt ? theirAttempt.score : 0);
                const opponentScore = iAmChallenger
                    ? (theirAttempt ? theirAttempt.score : 0)
                    : (myAttempt ? myAttempt.score : 0);

                return {
                    id: c.id,
                    challengerId: c.challengerId,
                    opponentId: c.opponentId,
                    subject: c.subject,
                    topic: c.topic,
                    createdAt: c.createdAt.toISOString(), // Convert to ISO string
                    status: c.status,
                    result: resultStatus, // VICTORY, DEFEAT, DRAW, PENDING
                    challengerScore: challengerScore,
                    opponentScore: opponentScore,
                    winnerId: c.winnerId || null,
                    scores: {
                        me: myAttempt ? myAttempt.score : 0,
                        them: theirAttempt ? theirAttempt.score : 0
                    }
                };
            });

            // Calculate head-to-head stats
            const myWins = formattedHistory.filter(h => h.result === 'VICTORY').length;
            const myLosses = formattedHistory.filter(h => h.result === 'DEFEAT').length;
            const draws = formattedHistory.filter(h => h.result === 'DRAW').length;

            return res.status(200).json({
                success: true,
                data: {
                    opponentName: targetProfile.username || 'Student',
                    matches: formattedHistory,
                    stats: {
                        wins: myWins,
                        losses: myLosses,
                        draws: draws
                    }
                }
            });

        } catch (error) {
            logger.error('Error fetching head-to-head history:', error);
            return res.status(500).json({ success: false, message: 'Internal server error' });
        }
    }
}