import { Request, Response } from 'express';
import odysseyService from '../services/OdysseyService';
import AchievementTriggers from '../utils/achievementTriggers';
import { getUserFromToken } from '../middlewares/rbac';
import { UserRepository } from '../repositories/UserRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import logger from '../utils/logger';
import { param } from '../utils/param';

export class OdysseyController {
    private userRepo = new UserRepository();
    private studentRepo = new StudentProfileRepository();

    /** * POST /api/odyssey/init 
     * Starts or resumes a journey
     */
    initJourney = async (req: Request, res: Response) => {
        try {
            const { studentProfileId, subjectName } = req.body;

            if (!studentProfileId || !subjectName) {
                return res.status(400).json({ success: false, error: "Missing ID or Subject" });
            }

            const journey = await odysseyService.startOrResumeJourney(studentProfileId, subjectName);
            
            // Trigger achievement for game creation (always trigger for odyssey init)
            try {
                const profile = await this.studentRepo.findById(studentProfileId);
                if (profile && journey) {
                    const user = await this.userRepo.findById(profile.userId);
                    if (user) {
                        // Always trigger game creation achievement when odyssey is initialized
                        // The AchievementEngine will handle deduplication based on user's total game count
                        await AchievementTriggers.triggerGameCreated(user.id, journey.id, {
                            subject: subjectName,
                            gameType: 'odyssey'
                        });
                        
                        logger.info('Game creation achievement trigger completed', {
                            userId: user.id,
                            gameId: journey.id,
                            subject: subjectName,
                            journeyCreatedAt: journey.createdAt
                        });
                    }
                }
            } catch (achievementError) {
                // Log achievement error but don't fail the journey creation
                logger.error('Error triggering game creation achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    stack: achievementError instanceof Error ? achievementError.stack : undefined,
                    studentProfileId,
                    subjectName,
                    journeyId: journey?.id,
                    journeyCreatedAt: journey?.createdAt
                });
            }
            
            res.json({
                success: true,
                data: journey
            });
        } catch (error: any) {
            logger.error('[Odyssey] Initialization failed', { error: error.message });
            res.status(500).json({ success: false, error: "Game failed to start" });
        }
    }

    /** * POST /api/odyssey/boss 
     * Triggers AI boss generation for the current chapter
     */
    generateBossForChapter = async (req: Request, res: Response) => {
        try {
            const { progressId } = req.body;

            if (!progressId) {
                return res.status(400).json({ success: false, error: "Progress ID is required" });
            }

            const bossData = await odysseyService.generateBossForChapter(progressId);

            res.json({
                success: true,
                data: bossData
            });
        } catch (error: any) {
            logger.error('[Odyssey Controller] Boss generation failed', { error: error.message });
            res.status(500).json({ success: false, error: "Failed to summon boss" });
        }
    }

    /** * POST /api/odyssey/boss-quest 
     * Generate boss battle quest (harder questions for final challenge)
     */
    generateBossQuest = async (req: Request, res: Response) => {
        try {
            const { progressId } = req.body;

            if (!progressId) {
                return res.status(400).json({ success: false, error: "Progress ID is required" });
            }

            const questData = await odysseyService.generateBossQuest(progressId);

            res.json({
                success: true,
                data: questData
            });
        } catch (error: any) {
            logger.error('[Odyssey Controller] Boss quest generation failed', { error: error.message });
            res.status(500).json({ success: false, error: "Failed to generate boss quest" });
        }
    }

    /** * GET /api/odyssey/progress/:studentProfileId 
     * Fetches all subjects the student is currently playing
     */
    getAllMyProgress = async (req: Request, res: Response) => {
        try {
            const studentProfileId = param(req.params.studentProfileId);

            if (!studentProfileId) {
                return res.status(400).json({ success: false, error: "Student Profile ID is required" });
            }

            const allProgress = await odysseyService.getAllMyProgress(studentProfileId);

            res.json({
                success: true,
                data: allProgress
            });
        } catch (error: any) {
            logger.error('[Odyssey Controller] Failed to fetch progress', { error: error.message });
            res.status(500).json({ success: false, error: "Could not retrieve your journeys" });
        }
    }

    /** * POST /api/odyssey/quest 
     * Generate a chapter quest (lesson + quiz)
     */
    generateChapterQuest = async (req: Request, res: Response) => {
        try {
            const { progressId } = req.body;

            if (!progressId) {
                return res.status(400).json({ success: false, error: "Progress ID is required" });
            }

            const questData = await odysseyService.generateChapterQuest(progressId);

            res.json({
                success: true,
                data: questData
            });
        } catch (error: any) {
            logger.error('[Odyssey Controller] Quest generation failed', { error: error.message });
            res.status(500).json({ success: false, error: "Failed to generate quest" });
        }
    }

    /** * POST /api/odyssey/complete-chapter 
     * Complete a chapter and update progress
     */
    completeChapter = async (req: Request, res: Response) => {
        try {
            const { progressId, score } = req.body;

            if (!progressId || score === undefined) {
                return res.status(400).json({ success: false, error: "Progress ID and score are required" });
            }

            const result = await odysseyService.completeChapter(progressId, score);

            // Trigger achievement for chapter completion
            try {
                const { keycloakId } = getUserFromToken(req);
                if (keycloakId) {
                    const user = await this.userRepo.findByKeycloakId(keycloakId);
                    if (user) {
                        await AchievementTriggers.triggerChapterCompleted(user.id, progressId, {
                            score,
                            gameType: 'odyssey'
                        });
                        
                        logger.info('Chapter completion achievement trigger completed', {
                            userId: user.id,
                            progressId,
                            score
                        });
                    }
                }
            } catch (achievementError) {
                // Log achievement error but don't fail the chapter completion
                logger.error('Error triggering chapter completion achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    stack: achievementError instanceof Error ? achievementError.stack : undefined,
                    progressId,
                    score
                });
            }

            res.json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('[Odyssey Controller] Chapter completion failed', { error: error.message });
            res.status(500).json({ success: false, error: "Failed to complete chapter" });
        }
    }

    /** * POST /api/odyssey/complete-boss 
     * Complete the boss battle and finish the world
     */
    completeBossBattle = async (req: Request, res: Response) => {
        try {
            const { progressId, score } = req.body;

            if (!progressId || score === undefined) {
                return res.status(400).json({ success: false, error: "Progress ID and score are required" });
            }

            const result = await odysseyService.completeBossBattle(progressId, score);

            // Trigger achievements for boss defeat and game completion (only if passed)
            try {
                const { keycloakId } = getUserFromToken(req);
                if (keycloakId) {
                    const user = await this.userRepo.findByKeycloakId(keycloakId);
                    if (user) {
                        // Check if the boss battle was actually passed
                        // Boss battles require 60% to pass (3 out of 5 questions)
                        const totalQuestions = 5;
                        const percentage = (score / totalQuestions) * 100;
                        const passed = percentage >= 60;
                        
                        if (passed) {
                            // Trigger boss defeated achievement
                            await AchievementTriggers.triggerBossDefeated(user.id, progressId, {
                                score,
                                gameType: 'odyssey',
                                percentage
                            });
                            
                            // Trigger game completed achievement
                            await AchievementTriggers.triggerGameCompleted(user.id, progressId, {
                                score,
                                gameType: 'odyssey',
                                finalScore: score,
                                percentage
                            });
                            
                            logger.info('Boss defeat and game completion achievement triggers completed', {
                                userId: user.id,
                                progressId,
                                score,
                                percentage,
                                passed: true
                            });
                        } else {
                            logger.info('Boss battle failed, no achievement triggers', {
                                userId: user.id,
                                progressId,
                                score,
                                percentage,
                                passed: false
                            });
                        }
                    }
                }
            } catch (achievementError) {
                // Log achievement error but don't fail the boss battle completion
                logger.error('Error triggering boss/game completion achievements:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    stack: achievementError instanceof Error ? achievementError.stack : undefined,
                    progressId,
                    score
                });
            }

            res.json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('[Odyssey Controller] Boss battle completion failed', { error: error.message });
            res.status(500).json({ success: false, error: "Failed to complete boss battle" });
        }
    }
}

export default new OdysseyController();