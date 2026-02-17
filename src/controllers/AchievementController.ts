import { Request, Response } from 'express';
import { Achievement } from '../entities/Achievement';
import { AchievementTrigger, AchievementConditionType } from '../types/achievement.types';
import AchievementRepository from '../repositories/AchievementRepository';
import UserAchievementRepository from '../repositories/UserAchievementRepository';
import AchievementEngine from '../services/AchievementEngine';
import { getFileUrl } from '../config/multer.config';
import { getRelativeFilePath } from '../utils/uploadPaths';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';

export class AchievementController {
  
  /**
   * Create a new achievement (Super Admin only)
   */
  public async createAchievement(req: Request, res: Response): Promise<void> {
    try {
      const {
        title,
        description,
        icon,
        triggerType,
        conditionType,
        conditionValue,
        meta,
        points = 10,
        rarity = 'common'
      } = req.body;

      // Validate required fields
      if (!title || !description || !triggerType || !conditionType || conditionValue === undefined) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: title, description, triggerType, conditionType, conditionValue'
        });
        return;
      }

      // Validate enums
      if (!Object.values(AchievementTrigger).includes(triggerType)) {
        res.status(400).json({
          success: false,
          message: 'Invalid trigger type'
        });
        return;
      }

      if (!Object.values(AchievementConditionType).includes(conditionType)) {
        res.status(400).json({
          success: false,
          message: 'Invalid condition type'
        });
        return;
      }

      // Handle icon - either uploaded file or provided icon string
      let achievementIcon = icon;
      if (req.file) {
        // If file was uploaded, use the relative file path for database storage
        const relativePath = getRelativeFilePath('achievement-icons', req.file.filename);
        achievementIcon = getFileUrl(req, relativePath);
      }

      const achievement = await AchievementRepository.create({
        title,
        description,
        icon: achievementIcon,
        triggerType,
        conditionType,
        conditionValue: parseInt(conditionValue),
        meta: meta ? JSON.parse(meta) : {},
        points: parseInt(points),
        rarity,
        isActive: true
      });

      logger.info('[AchievementController] Achievement created', {
        achievementId: achievement.id,
        title: achievement.title,
        createdBy: getUserFromToken(req).keycloakId
      });

      res.status(201).json({
        success: true,
        data: achievement,
        message: 'Achievement created successfully'
      });

    } catch (error) {
      logger.error('[AchievementController] Error creating achievement', {
        error: error instanceof Error ? error.message : error,
        body: req.body
      });

      res.status(500).json({
        success: false,
        message: 'Failed to create achievement'
      });
    }
  }

  /**
   * Get all achievements
   */
  public async getAllAchievements(req: Request, res: Response): Promise<void> {
    try {
      const { active } = req.query;
      
      let achievements: Achievement[];
      if (active === 'true') {
        achievements = await AchievementRepository.findActive();
      } else {
        achievements = await AchievementRepository.findAll();
      }

      res.json({
        success: true,
        data: achievements,
        count: achievements.length
      });

    } catch (error) {
      logger.error('[AchievementController] Error fetching achievements', {
        error: error instanceof Error ? error.message : error
      });

      res.status(500).json({
        success: false,
        message: 'Failed to fetch achievements'
      });
    }
  }

  /**
   * Get achievement by ID
   */
  public async getAchievementById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const achievementId = Array.isArray(id) ? id[0] : id;
      const achievement = await AchievementRepository.findById(parseInt(achievementId));

      if (!achievement) {
        res.status(404).json({
          success: false,
          message: 'Achievement not found'
        });
        return;
      }

      res.json({
        success: true,
        data: achievement
      });

    } catch (error) {
      logger.error('[AchievementController] Error fetching achievement', {
        error: error instanceof Error ? error.message : error,
        achievementId: req.params.id
      });

      res.status(500).json({
        success: false,
        message: 'Failed to fetch achievement'
      });
    }
  }

  /**
   * Update achievement (Super Admin only)
   */
  public async updateAchievement(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const achievementId = Array.isArray(id) ? id[0] : id;
      const updates = req.body;

      // Handle icon update - either uploaded file or provided icon string
      if (req.file) {
        const relativePath = getRelativeFilePath('achievement-icons', req.file.filename);
        updates.icon = getFileUrl(req, relativePath);
      }

      // Parse meta if it's a string
      if (updates.meta && typeof updates.meta === 'string') {
        updates.meta = JSON.parse(updates.meta);
      }

      const achievement = await AchievementRepository.update(parseInt(achievementId), updates);

      if (!achievement) {
        res.status(404).json({
          success: false,
          message: 'Achievement not found'
        });
        return;
      }

      logger.info('[AchievementController] Achievement updated', {
        achievementId: achievement.id,
        updatedBy: getUserFromToken(req).keycloakId
      });

      res.json({
        success: true,
        data: achievement,
        message: 'Achievement updated successfully'
      });

    } catch (error) {
      logger.error('[AchievementController] Error updating achievement', {
        error: error instanceof Error ? error.message : error,
        achievementId: req.params.id
      });

      res.status(500).json({
        success: false,
        message: 'Failed to update achievement'
      });
    }
  }

  /**
   * Toggle achievement active status
   */
  public async toggleAchievementActive(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const achievementId = Array.isArray(id) ? id[0] : id;
      const achievement = await AchievementRepository.toggleActive(parseInt(achievementId));

      if (!achievement) {
        res.status(404).json({
          success: false,
          message: 'Achievement not found'
        });
        return;
      }

      logger.info('[AchievementController] Achievement status toggled', {
        achievementId: achievement.id,
        isActive: achievement.isActive,
        toggledBy: getUserFromToken(req).keycloakId
      });

      res.json({
        success: true,
        data: achievement,
        message: `Achievement ${achievement.isActive ? 'activated' : 'deactivated'} successfully`
      });

    } catch (error) {
      logger.error('[AchievementController] Error toggling achievement status', {
        error: error instanceof Error ? error.message : error,
        achievementId: req.params.id
      });

      res.status(500).json({
        success: false,
        message: 'Failed to toggle achievement status'
      });
    }
  }

  /**
   * Delete achievement (Super Admin only)
   */
  public async deleteAchievement(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const achievementId = Array.isArray(id) ? id[0] : id;
      const deleted = await AchievementRepository.delete(parseInt(achievementId));

      if (!deleted) {
        res.status(404).json({
          success: false,
          message: 'Achievement not found'
        });
        return;
      }

      logger.info('[AchievementController] Achievement deleted', {
        achievementId: achievementId,
        deletedBy: getUserFromToken(req).keycloakId
      });

      res.json({
        success: true,
        message: 'Achievement deleted successfully'
      });

    } catch (error) {
      logger.error('[AchievementController] Error deleting achievement', {
        error: error instanceof Error ? error.message : error,
        achievementId: req.params.id
      });

      res.status(500).json({
        success: false,
        message: 'Failed to delete achievement'
      });
    }
  }

  /**
   * Get user's achievements
   */
  public async getUserAchievements(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      logger.info('[AchievementController] getUserAchievements called', { keycloakId });

      if (!keycloakId) {
        logger.warn('[AchievementController] No keycloakId in request');
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      // Get the user from keycloakId to get the database user.id
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      logger.info('[AchievementController] User lookup result', { 
        keycloakId, 
        userFound: !!user, 
        userId: user?.id 
      });

      if (!user) {
        logger.warn('[AchievementController] User not found for keycloakId', { keycloakId });
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
        return;
      }

      // Use user.id (database user ID) for achievement lookup
      logger.info('[AchievementController] Fetching achievements for userId', { userId: user.id });
      const achievements = await AchievementEngine.getUserAchievements(user.id);
      logger.info('[AchievementController] Achievements fetched', { 
        userId: user.id, 
        count: achievements.length,
        achievements: achievements.map(a => ({ id: a.id, achievementId: a.achievementId, title: a.achievement?.title }))
      });

      res.json({
        success: true,
        data: achievements,
        count: achievements.length
      });

    } catch (error) {
      logger.error('[AchievementController] Error fetching user achievements', {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        keycloakId: getUserFromToken(req).keycloakId
      });

      res.status(500).json({
        success: false,
        message: 'Failed to fetch user achievements'
      });
    }
  }

  /**
   * Get achievement progress for a user
   * GET /api/achievements/user/progress
   */
  public async getUserAchievementProgress(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      
      if (!keycloakId) {
        res.status(401).json({ 
          success: false, 
          message: 'Authentication required' 
        });
        return;
      }

      // Get user from keycloakId
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        res.status(404).json({ 
          success: false, 
          message: 'User not found' 
        });
        return;
      }

      // Get all active achievements
      const achievements = await AchievementRepository.findActive();
      
      // Get user's earned achievements
      const userAchievements = await UserAchievementRepository.findByUserId(user.id);
      const earnedAchievementIds = new Set(userAchievements.map(ua => ua.achievementId));

      // Calculate progress for each achievement
      const progressData = await Promise.all(achievements.map(async (achievement: any) => {
        if (earnedAchievementIds.has(achievement.id)) {
          return {
            achievementId: achievement.id,
            progress: 100,
            currentValue: achievement.conditionValue,
            targetValue: achievement.conditionValue,
            isEarned: true
          };
        }

        // Calculate current progress based on trigger type
        let currentValue = 0;
        try {
          currentValue = await this.calculateCurrentProgress(user.id, achievement);
        } catch (error) {
          logger.error('Error calculating progress for achievement', {
            error: error instanceof Error ? error.message : error,
            userId: user.id,
            achievementId: achievement.id
          });
        }

        const progress = Math.min((currentValue / achievement.conditionValue) * 100, 100);

        return {
          achievementId: achievement.id,
          progress: Math.floor(progress),
          currentValue,
          targetValue: achievement.conditionValue,
          isEarned: false
        };
      }));

      res.status(200).json({
        success: true,
        data: progressData
      });

    } catch (error) {
      logger.error('Error getting user achievement progress:', error);
      res.status(500).json({ 
        success: false, 
        message: 'Internal server error' 
      });
    }
  }

  /**
   * Calculate current progress for an achievement
   */
  private async calculateCurrentProgress(userId: string, achievement: any): Promise<number> {
    // Get user's profile ID for database operations
    const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
    const studentProfileRepository = new StudentProfileRepository();
    
    const profile = await studentProfileRepository.findByUserId(userId);
    if (!profile) {
      return 0;
    }

    const { PostRepository } = await import('../repositories/PostRepository');
    const { StoryRepository } = await import('../repositories/StoryRepository');
    const { ChallengeRepository } = await import('../repositories/ChallengeRepository');
    const { OdysseyRepository } = await import('../repositories/OdysseyRepository');

    const postRepository = new PostRepository();
    const storyRepository = new StoryRepository();
    const challengeRepository = new ChallengeRepository();
    const odysseyRepository = new OdysseyRepository();

    // Use profile.id for all repository calls since they expect profile ID
    switch (achievement.triggerType) {
      // Post achievements
      case 'POST_CREATED':
        return await postRepository.getUserPostCount(profile.id);
      
      case 'POST_LIKE_RECEIVED':
        return await postRepository.getUserReceivedLikesCount(profile.id);
      
      case 'POST_COMMENT_RECEIVED':
        return await postRepository.getUserReceivedCommentsCount(profile.id);

      // Story achievements
      case 'STORY_CREATED':
        return await storyRepository.getUserStoryCount(profile.id);
      
      case 'STORY_VIEW_RECEIVED':
        return await storyRepository.getUserReceivedViewsCount(profile.id);
      
      case 'STORY_LIKE_RECEIVED':
        return await storyRepository.getUserReceivedStoryLikesCount(profile.id);

      // Challenge achievements
      case 'CHALLENGE_CREATED':
        return await challengeRepository.getUserChallengeCount(profile.id);
      
      case 'CHALLENGE_ACCEPTED':
        return await challengeRepository.getUserChallengesAcceptedCount(profile.id);
      
      case 'CHALLENGE_WON':
        return await challengeRepository.getUserWinCount(profile.id);

      // Game achievements
      case 'GAME_CREATED':
        return await odysseyRepository.getUserGameCount(profile.id);
      
      case 'GAME_COMPLETED':
        return await odysseyRepository.getUserCompletedGamesCount(profile.id);
      
      case 'CHAPTER_COMPLETED':
        return await odysseyRepository.getUserCompletedChaptersCount(profile.id);
      
      case 'BOSS_DEFEATED':
        return await odysseyRepository.getUserBossesDefeatedCount(profile.id);

      default:
        return 0;
    }
  }

  /**
   * Get user's achievement statistics
   */
  public async getUserAchievementStats(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      // Get the user from keycloakId to get the database user.id
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
        return;
      }

      // Use user.id (database user ID) for achievement stats
      const stats = await AchievementEngine.getUserAchievementStats(user.id);

      res.json({
        success: true,
        data: stats
      });

    } catch (error) {
      logger.error('[AchievementController] Error fetching user achievement stats', {
        error: error instanceof Error ? error.message : error,
        keycloakId: getUserFromToken(req).keycloakId
      });

      res.status(500).json({
        success: false,
        message: 'Failed to fetch user achievement statistics'
      });
    }
  }

  /**
   * Get achievement statistics (Admin only)
   */
  public async getAchievementStats(req: Request, res: Response): Promise<void> {
    try {
      const [achievementStats, topUsers, mostEarned] = await Promise.all([
        AchievementRepository.getAchievementStats(),
        UserAchievementRepository.getTopUsersByAchievements(10),
        UserAchievementRepository.getMostEarnedAchievements(10)
      ]);

      res.json({
        success: true,
        data: {
          achievements: achievementStats,
          topUsers,
          mostEarned
        }
      });

    } catch (error) {
      logger.error('[AchievementController] Error fetching achievement statistics', {
        error: error instanceof Error ? error.message : error
      });

      res.status(500).json({
        success: false,
        message: 'Failed to fetch achievement statistics'
      });
    }
  }

  /**
   * Debug user achievements (Development only)
   */
  public async debugUserAchievements(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      
      logger.info('[AchievementController] Debug - User achievements fetch', { keycloakId });

      if (!keycloakId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated',
          debug: { step: 'no_keycloak_id' }
        });
        return;
      }

      // Step 1: Get user from keycloakId
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      logger.info('[AchievementController] Debug - User lookup', { 
        keycloakId, 
        userFound: !!user, 
        userId: user?.id 
      });

      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found',
          debug: { keycloakId, step: 'user_not_found' }
        });
        return;
      }

      // Step 2: Try to get achievements using user.id
      const achievements = await AchievementEngine.getUserAchievements(user.id);
      logger.info('[AchievementController] Debug - Achievements lookup', { 
        userId: user.id, 
        achievementCount: achievements.length,
        achievements: achievements.map(a => ({
          id: a.id,
          achievementId: a.achievementId,
          title: a.achievement?.title,
          earnedAt: a.earnedAt
        }))
      });

      // Step 3: Also check stats
      const stats = await AchievementEngine.getUserAchievementStats(user.id);
      logger.info('[AchievementController] Debug - Stats lookup', { 
        userId: user.id, 
        stats 
      });

      res.json({
        success: true,
        debug: {
          keycloakId,
          userId: user.id,
          achievementCount: achievements.length,
          achievements: achievements.map(a => ({
            id: a.id,
            achievementId: a.achievementId,
            title: a.achievement?.title,
            earnedAt: a.earnedAt
          })),
          stats
        }
      });

    } catch (error) {
      logger.error('[AchievementController] Debug error', {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        keycloakId: getUserFromToken(req).keycloakId
      });

      res.status(500).json({
        success: false,
        message: 'Debug failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Test achievement trigger (Development only)
   */
  public async testAchievementTrigger(req: Request, res: Response): Promise<void> {
    try {
      const { trigger, metadata } = req.body;
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      if (!trigger || !Object.values(AchievementTrigger).includes(trigger)) {
        res.status(400).json({
          success: false,
          message: 'Invalid or missing trigger'
        });
        return;
      }

      // Get the user from keycloakId to get the database user.id
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
        return;
      }

      // Use user.id (database user ID) for achievement trigger
      AchievementEngine.emitEvent({
        userId: user.id,
        userType: 'STUDENT',
        trigger,
        metadata
      });

      res.json({
        success: true,
        message: 'Achievement trigger test event emitted'
      });

    } catch (error) {
      logger.error('[AchievementController] Error testing achievement trigger', {
        error: error instanceof Error ? error.message : error,
        body: req.body
      });

      res.status(500).json({
        success: false,
        message: 'Failed to test achievement trigger'
      });
    }
  }

  /**
   * Debug Odyssey Repository methods (Development only)
   */
  public async debugOdysseyRepository(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      
      if (!keycloakId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      const { UserRepository } = await import('../repositories/UserRepository');
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const { OdysseyRepository } = await import('../repositories/OdysseyRepository');
      
      const userRepository = new UserRepository();
      const studentProfileRepository = new StudentProfileRepository();
      const odysseyRepository = new OdysseyRepository();

      // Get user and profile
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
        return;
      }

      const profile = await studentProfileRepository.findByUserId(user.id);
      if (!profile) {
        res.status(404).json({
          success: false,
          message: 'Profile not found'
        });
        return;
      }

      // Test all odyssey repository methods
      const gameCount = await odysseyRepository.getUserGameCount(profile.id);
      const completedGamesCount = await odysseyRepository.getUserCompletedGamesCount(profile.id);
      const completedChaptersCount = await odysseyRepository.getUserCompletedChaptersCount(profile.id);
      const bossesDefeatedCount = await odysseyRepository.getUserBossesDefeatedCount(profile.id);
      const totalXP = await odysseyRepository.getUserTotalExperiencePoints(profile.id);

      logger.info('[AchievementController] Odyssey Repository Debug Results', {
        userId: user.id,
        profileId: profile.id,
        gameCount,
        completedGamesCount,
        completedChaptersCount,
        bossesDefeatedCount,
        totalXP
      });

      res.json({
        success: true,
        debug: {
          userId: user.id,
          profileId: profile.id,
          odysseyStats: {
            gameCount,
            completedGamesCount,
            completedChaptersCount,
            bossesDefeatedCount,
            totalXP
          }
        }
      });

    } catch (error) {
      logger.error('[AchievementController] Odyssey Repository Debug error', {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined
      });

      res.status(500).json({
        success: false,
        message: 'Odyssey Repository debug failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Debug Chapter Completion Achievement (Development only)
   */
  public async debugChapterCompletion(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      
      if (!keycloakId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      const { UserRepository } = await import('../repositories/UserRepository');
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const { OdysseyRepository } = await import('../repositories/OdysseyRepository');
      
      const userRepository = new UserRepository();
      const studentProfileRepository = new StudentProfileRepository();
      const odysseyRepository = new OdysseyRepository();

      // Get user and profile
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
        return;
      }

      const profile = await studentProfileRepository.findByUserId(user.id);
      if (!profile) {
        res.status(404).json({
          success: false,
          message: 'Profile not found'
        });
        return;
      }

      // Get detailed chapter completion info
      const completedChaptersCount = await odysseyRepository.getUserCompletedChaptersCount(profile.id);
      
      // Get all user's odyssey progresses for detailed breakdown
      const AppDataSource = (await import('../ormconfig')).default;
      const progressRepo = AppDataSource.getRepository('StudentOdysseyProgress');
      const progresses = await progressRepo.find({
        where: { studentProfileId: profile.id },
        relations: ['currentQuestPath']
      });

      // Calculate chapter breakdown
      const chapterBreakdown = progresses.map(progress => {
        let chaptersCompleted = 0;
        if (progress.status === 'BOSS_READY' || progress.status === 'COMPLETED') {
          chaptersCompleted = 5;
        } else if (progress.currentQuestPath) {
          chaptersCompleted = Math.max(0, (progress.currentQuestPath.order || 1) - 1);
        }
        
        return {
          subject: progress.subjectName,
          status: progress.status,
          currentChapter: progress.currentQuestPath?.order || 1,
          chaptersCompleted,
          experiencePoints: progress.experiencePoints
        };
      });

      // Check if user has any chapter completion achievements
      const chapterAchievements = await AchievementRepository.findByTrigger(AchievementTrigger.CHAPTER_COMPLETED);
      const userAchievements = await AchievementEngine.getUserAchievements(user.id);
      const chapterAchievementsEarned = userAchievements.filter(ua => 
        chapterAchievements.some(ca => ca.id === ua.achievementId)
      );

      logger.info('[AchievementController] Chapter Completion Debug Results', {
        userId: user.id,
        profileId: profile.id,
        completedChaptersCount,
        chapterBreakdown,
        availableChapterAchievements: chapterAchievements.length,
        earnedChapterAchievements: chapterAchievementsEarned.length
      });

      res.json({
        success: true,
        debug: {
          userId: user.id,
          profileId: profile.id,
          completedChaptersCount,
          chapterBreakdown,
          achievements: {
            available: chapterAchievements.map(a => ({
              id: a.id,
              title: a.title,
              conditionValue: a.conditionValue,
              isActive: a.isActive
            })),
            earned: chapterAchievementsEarned.map(ua => ({
              id: ua.id,
              achievementId: ua.achievementId,
              earnedAt: ua.earnedAt
            }))
          }
        }
      });

    } catch (error) {
      logger.error('[AchievementController] Chapter Completion Debug error', {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined
      });

      res.status(500).json({
        success: false,
        message: 'Chapter completion debug failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Test Chapter Completion Trigger (Development only)
   */
  public async testChapterCompletionTrigger(req: Request, res: Response): Promise<void> {
    try {
      const { keycloakId } = getUserFromToken(req);
      
      if (!keycloakId) {
        res.status(401).json({
          success: false,
          message: 'User not authenticated'
        });
        return;
      }

      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        res.status(404).json({
          success: false,
          message: 'User not found'
        });
        return;
      }

      // Manually trigger chapter completion achievement
      const AchievementTriggers = (await import('../utils/achievementTriggers')).default;
      
      await AchievementTriggers.triggerChapterCompleted(user.id, 'test-progress-id', {
        score: 4,
        gameType: 'odyssey',
        testTrigger: true
      });

      logger.info('[AchievementController] Manual chapter completion trigger sent', {
        userId: user.id,
        keycloakId
      });

      res.json({
        success: true,
        message: 'Chapter completion achievement trigger sent',
        userId: user.id
      });

    } catch (error) {
      logger.error('[AchievementController] Error testing chapter completion trigger', {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined
      });

      res.status(500).json({
        success: false,
        message: 'Failed to test chapter completion trigger',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export default new AchievementController();