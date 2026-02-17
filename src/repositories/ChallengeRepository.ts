import AppDataSource from '../ormconfig';
import { Challenge, ChallengeStatus } from '../entities/Challenge';
import { ChallengeQuestion } from '../entities/ChallengeQuestion';
import { ChallengeAttempt } from '../entities/ChallengeAttempt';
import { Brackets, LessThan } from 'typeorm';

export class ChallengeRepository {
    private challengeRepo = AppDataSource.getRepository(Challenge);
    private questionRepo = AppDataSource.getRepository(ChallengeQuestion);
    private attemptRepo = AppDataSource.getRepository(ChallengeAttempt);

    /**
     * Create the main Challenge record
     */
    async createChallenge(data: Partial<Challenge>): Promise<Challenge> {
        const challenge = this.challengeRepo.create(data);
        return await this.challengeRepo.save(challenge);
    }

    /**
     * Bulk save the AI generated questions
     */
    async saveQuestions(questions: Partial<ChallengeQuestion>[]): Promise<ChallengeQuestion[]> {
        const entities = this.questionRepo.create(questions);
        return await this.questionRepo.save(entities);
    }

    /**
     * Find a challenge by ID with all relations needed for gameplay
     */
    async findById(id: string): Promise<Challenge | null> {
        return await this.challengeRepo.findOne({
            where: { id },
            relations: [
                'challenger', 
                'challenger.user', 
                'opponent', 
                'opponent.user', 
                'questions', 
                'attempts'
            ]
        });
    }

    /**
     * Record a user's score
     */
    async createAttempt(data: {
        challengeId: string;
        studentId: string;
        score: number;
        timeTaken: number;
    }): Promise<ChallengeAttempt> {
        const attempt = this.attemptRepo.create(data);
        return await this.attemptRepo.save(attempt);
    }

    /**
     * Check if a specific student has already played this challenge
     */
    async hasUserPlayed(challengeId: string, studentId: string): Promise<boolean> {
        const count = await this.attemptRepo.count({
            where: { challengeId, studentId }
        });
        return count > 0;
    }

    /**
     * Update the Challenge status and winner
     */
    async completeChallenge(
        challengeId: string, 
        winnerId: string | null, // null for tie
        status: ChallengeStatus = ChallengeStatus.COMPLETED
    ): Promise<void> {
        await this.challengeRepo.update(challengeId, {
            winnerId: winnerId ? winnerId : undefined,
            status: status,
            completedAt: new Date()
        });
    }

    async getUserStats(studentId: string) {
        // Count how many challenges this student won
        const wins = await this.challengeRepo.count({
            where: { 
                winnerId: studentId,
                status: ChallengeStatus.COMPLETED
            }
        });

        // Sum up total score from COMPLETED challenges only
        const { totalScore } = await this.attemptRepo
            .createQueryBuilder("attempt")
            .innerJoin("attempt.challenge", "challenge")
            .select("SUM(attempt.score)", "totalScore")
            .where("attempt.studentId = :studentId", { studentId })
            .andWhere("challenge.status = :status", { status: ChallengeStatus.COMPLETED })
            .getRawOne();

        // Count total COMPLETED games played
        const totalGames = await this.attemptRepo
            .createQueryBuilder("attempt")
            .innerJoin("attempt.challenge", "challenge")
            .where("attempt.studentId = :studentId", { studentId })
            .andWhere("challenge.status = :status", { status: ChallengeStatus.COMPLETED })
            .getCount();

        return {
            wins,
            totalGames,
            totalScore: parseInt(totalScore) || 0,
            winRate: totalGames > 0 ? ((wins / totalGames) * 100).toFixed(1) + '%' : '0%'
        };
    }

    /**
     * Get history between two specific students (Head-to-Head)
     * Ordered by newest first
     */
    async getHeadToHeadHistory(studentId1: string, studentId2: string): Promise<Challenge[]> {
        return await this.challengeRepo.createQueryBuilder("challenge")
            .leftJoinAndSelect("challenge.winner", "winner")
            .leftJoinAndSelect("challenge.attempts", "attempts") // We need scores
            .leftJoinAndSelect("attempts.student", "attemptStudent") // To know whose score it is
            .where(new Brackets(qb => {
                // Case 1: ID1 challenged ID2
                qb.where("challenge.challengerId = :id1 AND challenge.opponentId = :id2", { id1: studentId1, id2: studentId2 })
                // Case 2: ID2 challenged ID1
                .orWhere("challenge.challengerId = :id2 AND challenge.opponentId = :id1", { id1: studentId1, id2: studentId2 });
            }))
            .andWhere("challenge.status != :pending", { pending: 'pending' }) // Optional: Only show finished/active games? Or keep all.
            .orderBy("challenge.createdAt", "DESC")
            .getMany();
    }

    /**
     * Get all pending challenges where the user is the opponent
     */
    async getPendingChallengesForUser(opponentId: string): Promise<Challenge[]> {
        return await this.challengeRepo.find({
            where: { 
                opponentId: opponentId,
                status: ChallengeStatus.PENDING
            },
            relations: [
                'challenger',
                'challenger.user',
                'attempts'
            ],
            order: {
                createdAt: 'DESC'
            }
        });
    }

    async markExpiredChallenges(hours: number = 24): Promise<number> {
        const cutoffDate = new Date();
        cutoffDate.setHours(cutoffDate.getHours() - hours);

        const result = await this.challengeRepo.update(
            { 
                status: ChallengeStatus.PENDING, 
                createdAt: LessThan(cutoffDate) 
            },
            { 
                status: ChallengeStatus.EXPIRED 
            }
        );

        return result.affected || 0;
    }

    async getUserWinCount(userId: string): Promise<number> {
        return await this.challengeRepo
            .createQueryBuilder('challenge')
            .where('challenge.winnerId = :userId', { userId })
            .getCount();
    }

    // Achievement-related methods
    async getUserChallengeCount(userId: string): Promise<number> {
        return await this.challengeRepo.count({
            where: { challengerId: userId }
        });
    }

    async getUserChallengesAcceptedCount(userId: string): Promise<number> {
        // Count how many challenges created by this user were accepted (in progress or completed)
        return await this.challengeRepo.count({
            where: [
                { 
                    challengerId: userId,
                    status: ChallengeStatus.IN_PROGRESS
                },
                { 
                    challengerId: userId,
                    status: ChallengeStatus.COMPLETED
                }
            ]
        });
    }

    async getUserAcceptedChallengesCount(userId: string): Promise<number> {
        // Count how many challenges this user has accepted (participated in as opponent)
        return await this.challengeRepo.count({
            where: [
                { 
                    opponentId: userId,
                    status: ChallengeStatus.IN_PROGRESS
                },
                { 
                    opponentId: userId,
                    status: ChallengeStatus.COMPLETED
                }
            ]
        });
    }

    async getChallengeEngagementCount(challengeId: string): Promise<number> {
        // Count total attempts on this challenge (engagement metric)
        return await this.attemptRepo.count({
            where: { challengeId }
        });
    }

}

export default new ChallengeRepository();