import { EventEmitter } from 'events';
import { Achievement } from '../entities/Achievement';
import { UserAchievement } from '../entities/UserAchievement';
import { AchievementTrigger, AchievementConditionType, AchievementEventData } from '../types/achievement.types';
import AchievementRepository from '../repositories/AchievementRepository';
import UserAchievementRepository from '../repositories/UserAchievementRepository';
import logger from '../utils/logger';

// Import other repositories for condition checking
import { PostRepository } from '../repositories/PostRepository';
import { StoryRepository } from '../repositories/StoryRepository';
import { ChallengeRepository } from '../repositories/ChallengeRepository';
import { OdysseyRepository } from '../repositories/OdysseyRepository';

export class AchievementEngine extends EventEmitter {
  private static instance: AchievementEngine;
  private postRepository: PostRepository;
  private storyRepository: StoryRepository;
  private challengeRepository: ChallengeRepository;
  private odysseyRepository: OdysseyRepository;

  private constructor() {
    super();
    try {
      this.postRepository = new PostRepository();
      this.storyRepository = new StoryRepository();
      this.challengeRepository = new ChallengeRepository();
      this.odysseyRepository = new OdysseyRepository();
      this.setupEventListeners();
      logger.info('[AchievementEngine] Initialized with all repositories');
    } catch (error) {
      logger.error('[AchievementEngine] Error during initialization', {
        error: error instanceof Error ? error.message : error
      });
      throw error;
    }
  }

  public static getInstance(): AchievementEngine {
    if (!AchievementEngine.instance) {
      AchievementEngine.instance = new AchievementEngine();
    }
    return AchievementEngine.instance;
  }

  private setupEventListeners(): void {
    // Listen for all achievement trigger events
    Object.values(AchievementTrigger).forEach(trigger => {
      this.on(trigger, (eventData: AchievementEventData) => {
        this.processAchievementEvent(eventData);
      });
    });
  }

  /**
   * Emit an achievement event
   */
  public emitEvent(eventData: AchievementEventData): void {
    eventData.timestamp = eventData.timestamp || new Date();
    
    logger.info('[AchievementEngine] Event emitted', {
      trigger: eventData.trigger,
      userId: eventData.userId,
      metadata: eventData.metadata
    });

    this.emit(eventData.trigger, eventData);
  }

  /**
   * Process an achievement event and check for eligible achievements
   */
  private async processAchievementEvent(eventData: AchievementEventData): Promise<void> {
    try {
      // Get all active achievements for this trigger
      const achievements = await AchievementRepository.findByTrigger(eventData.trigger);
      
      if (achievements.length === 0) {
        logger.debug(`[AchievementEngine] No achievements found for trigger: ${eventData.trigger}`);
        return;
      }

      logger.info(`[AchievementEngine] Processing ${achievements.length} achievements for trigger: ${eventData.trigger}`);

      // Check each achievement
      for (const achievement of achievements) {
        await this.checkAndAwardAchievement(achievement, eventData);
      }
    } catch (error) {
      logger.error('[AchievementEngine] Error processing achievement event', {
        error: error instanceof Error ? error.message : error,
        eventData
      });
    }
  }

  /**
   * Check if user is eligible for an achievement and award it
   */
  private async checkAndAwardAchievement(achievement: Achievement, eventData: AchievementEventData): Promise<void> {
    try {
      // Check if user already has this achievement
      const hasAchievement = await UserAchievementRepository.hasUserEarnedAchievement(
        eventData.userId,
        achievement.id
      );

      if (hasAchievement) {
        logger.debug(`[AchievementEngine] User ${eventData.userId} already has achievement ${achievement.id}`);
        return;
      }

      // Check if user meets the conditions
      const isEligible = await this.checkAchievementCondition(achievement, eventData);
      
      if (isEligible) {
        await this.awardAchievement(achievement, eventData);
      }
    } catch (error) {
      logger.error('[AchievementEngine] Error checking achievement eligibility', {
        error: error instanceof Error ? error.message : error,
        achievementId: achievement.id,
        userId: eventData.userId
      });
    }
  }

  /**
   * Check if user meets the achievement condition
   */
  private async checkAchievementCondition(achievement: Achievement, eventData: AchievementEventData): Promise<boolean> {
    try {
      switch (achievement.conditionType) {
        case AchievementConditionType.FIRST_TIME:
          return await this.checkFirstTimeCondition(achievement, eventData);
        
        case AchievementConditionType.COUNT:
          return await this.checkCountCondition(achievement, eventData);
        
        default:
          logger.warn(`[AchievementEngine] Unknown condition type: ${achievement.conditionType}`);
          return false;
      }
    } catch (error) {
      logger.error('[AchievementEngine] Error checking achievement condition', {
        error: error instanceof Error ? error.message : error,
        achievementId: achievement.id,
        conditionType: achievement.conditionType
      });
      return false;
    }
  }

  /**
   * Check first-time condition (always true for first occurrence)
   */
  private async checkFirstTimeCondition(achievement: Achievement, eventData: AchievementEventData): Promise<boolean> {
    // For first-time achievements, just being triggered means they qualify
    return true;
  }

  /**
   * Check count-based condition
   */
  private async checkCountCondition(achievement: Achievement, eventData: AchievementEventData): Promise<boolean> {
    let currentCount = 0;

    // Convert user ID to profile ID for database operations
    const profileId = await this.getUserProfileId(eventData.userId);
    if (!profileId) {
      logger.warn('[AchievementEngine] Could not get profile ID for user', { userId: eventData.userId });
      return false;
    }

    logger.info('[AchievementEngine] Checking count condition', {
      achievementId: achievement.id,
      triggerType: achievement.triggerType,
      conditionValue: achievement.conditionValue,
      userId: eventData.userId,
      profileId
    });

    switch (achievement.triggerType) {
      // Content creation achievements
      case AchievementTrigger.POST_CREATED:
        currentCount = await this.postRepository.getUserPostCount(profileId);
        break;
      
      case AchievementTrigger.STORY_CREATED:
        currentCount = await this.storyRepository.getUserStoryCount(profileId);
        break;
      
      case AchievementTrigger.CHALLENGE_CREATED:
        currentCount = await this.challengeRepository.getUserChallengeCount(profileId);
        break;

      // Engagement received achievements - use repository methods to get actual counts
      case AchievementTrigger.POST_LIKE_RECEIVED:
        // Count total likes received across all user's posts
        currentCount = await this.postRepository.getUserReceivedLikesCount(profileId);
        break;

      case AchievementTrigger.POST_COMMENT_RECEIVED:
        // Count total comments received across all user's posts
        currentCount = await this.postRepository.getUserReceivedCommentsCount(profileId);
        break;

      case AchievementTrigger.STORY_VIEW_RECEIVED:
        // Count total views received across all user's stories
        currentCount = await this.storyRepository.getUserReceivedViewsCount(profileId);
        break;

      case AchievementTrigger.STORY_LIKE_RECEIVED:
        // Count total likes received across all user's stories
        currentCount = await this.storyRepository.getUserReceivedStoryLikesCount(profileId);
        break;

      case AchievementTrigger.CHALLENGE_ACCEPTED:
        try {
          // Count how many challenges this user has accepted (participated in as opponent)
          currentCount = await this.challengeRepository.getUserAcceptedChallengesCount(profileId);
          logger.info('[AchievementEngine] CHALLENGE_ACCEPTED count check', {
            profileId,
            currentCount,
            conditionValue: achievement.conditionValue
          });
        } catch (error) {
          logger.error('[AchievementEngine] Error getting accepted challenges count', {
            error: error instanceof Error ? error.message : error,
            profileId
          });
          return false;
        }
        break;

      case AchievementTrigger.CHALLENGE_WON:
        // Count how many challenges user has won
        currentCount = await this.challengeRepository.getUserWinCount(profileId);
        break;

      // Game-related achievements
      case AchievementTrigger.GAME_CREATED:
        try {
          currentCount = await this.odysseyRepository.getUserGameCount(profileId);
          logger.info('[AchievementEngine] GAME_CREATED count check', {
            profileId,
            currentCount,
            conditionValue: achievement.conditionValue
          });
        } catch (error) {
          logger.error('[AchievementEngine] Error getting game count', {
            error: error instanceof Error ? error.message : error,
            profileId
          });
          return false;
        }
        break;

      case AchievementTrigger.GAME_COMPLETED:
        try {
          currentCount = await this.odysseyRepository.getUserCompletedGamesCount(profileId);
          logger.info('[AchievementEngine] GAME_COMPLETED count check', {
            profileId,
            currentCount,
            conditionValue: achievement.conditionValue
          });
        } catch (error) {
          logger.error('[AchievementEngine] Error getting completed games count', {
            error: error instanceof Error ? error.message : error,
            profileId
          });
          return false;
        }
        break;

      case AchievementTrigger.CHAPTER_COMPLETED:
        try {
          currentCount = await this.odysseyRepository.getUserCompletedChaptersCount(profileId);
          logger.info('[AchievementEngine] CHAPTER_COMPLETED count check', {
            profileId,
            currentCount,
            conditionValue: achievement.conditionValue
          });
        } catch (error) {
          logger.error('[AchievementEngine] Error getting completed chapters count', {
            error: error instanceof Error ? error.message : error,
            profileId
          });
          return false;
        }
        break;

      case AchievementTrigger.BOSS_DEFEATED:
        try {
          currentCount = await this.odysseyRepository.getUserBossesDefeatedCount(profileId);
          logger.info('[AchievementEngine] BOSS_DEFEATED count check', {
            profileId,
            currentCount,
            conditionValue: achievement.conditionValue
          });
        } catch (error) {
          logger.error('[AchievementEngine] Error getting bosses defeated count', {
            error: error instanceof Error ? error.message : error,
            profileId
          });
          return false;
        }
        break;
      
      default:
        logger.warn(`[AchievementEngine] Count condition not implemented for trigger: ${achievement.triggerType}`);
        return false;
    }

    const isEligible = currentCount >= achievement.conditionValue;
    
    logger.info('[AchievementEngine] Count condition result', {
      achievementId: achievement.id,
      triggerType: achievement.triggerType,
      currentCount,
      conditionValue: achievement.conditionValue,
      isEligible,
      userId: eventData.userId,
      profileId
    });

    return isEligible;
  }

  /**
   * Get profile ID from user ID for database operations that need profile ID
   */
  private async getUserProfileId(userId: string): Promise<string | null> {
    try {
      logger.info('[AchievementEngine] Converting userId to profileId', { userId });
      
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const studentProfileRepository = new StudentProfileRepository();
      
      const profile = await studentProfileRepository.findByUserId(userId);
      if (!profile) {
        logger.warn('[AchievementEngine] Profile not found for userId', { userId });
        return null;
      }

      logger.info('[AchievementEngine] Successfully converted userId to profileId', { 
        userId, 
        profileId: profile.id 
      });
      return profile.id;
    } catch (error) {
      logger.error('[AchievementEngine] Error getting profile ID', {
        error: error instanceof Error ? error.message : error,
        stack: error instanceof Error ? error.stack : undefined,
        userId
      });
      return null;
    }
  }

  /**
   * Award achievement to user
   */
  private async awardAchievement(achievement: Achievement, eventData: AchievementEventData): Promise<void> {
    try {
      logger.info('[AchievementEngine] Awarding achievement', {
        userId: eventData.userId,
        achievementId: achievement.id,
        achievementTitle: achievement.title,
        points: achievement.points
      });

      const userAchievement = await UserAchievementRepository.create({
        userId: eventData.userId,
        achievementId: achievement.id,
        earnedData: {
          metadata: eventData.metadata
        }
      });

      logger.info('[AchievementEngine] Achievement awarded successfully', {
        userId: eventData.userId,
        achievementId: achievement.id,
        achievementTitle: achievement.title,
        points: achievement.points,
        userAchievementId: userAchievement.id
      });

      // Emit achievement awarded event for notifications, etc.
      this.emit('achievement_awarded', {
        userId: eventData.userId,
        achievement,
        userAchievement,
        eventData
      });

    } catch (error) {
      logger.error('[AchievementEngine] Error awarding achievement', {
        error: error instanceof Error ? error.message : error,
        userId: eventData.userId,
        achievementId: achievement.id
      });
    }
  }

  /**
   * Get user's achievements
   */
  public async getUserAchievements(userId: string): Promise<UserAchievement[]> {
    return await UserAchievementRepository.findByUserId(userId);
  }

  /**
   * Get user's achievement stats
   */
  public async getUserAchievementStats(userId: string): Promise<{
    totalAchievements: number;
    totalPoints: number;
    recentAchievements: UserAchievement[];
    byRarity: { rarity: string; count: number; totalPoints: number }[];
  }> {
    const [totalAchievements, totalPoints, recentAchievements, byRarity] = await Promise.all([
      UserAchievementRepository.getUserAchievementCount(userId),
      UserAchievementRepository.getUserPointsTotal(userId),
      UserAchievementRepository.getRecentAchievements(userId, 5),
      UserAchievementRepository.getUserAchievementsByRarity(userId)
    ]);

    return {
      totalAchievements,
      totalPoints,
      recentAchievements,
      byRarity
    };
  }
}

// Export singleton instance
export default AchievementEngine.getInstance();