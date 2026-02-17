import { AchievementTrigger, AchievementEventData } from '../types/achievement.types';
import { AchievementEngine } from '../services/AchievementEngine';
import { PostRepository } from '../repositories/PostRepository';
import { CommentRepository } from '../repositories/CommentRepository';
import { LikeRepository } from '../repositories/LikeRepository';
import { FollowRepository } from '../repositories/FollowRepository';
import { StoryRepository } from '../repositories/StoryRepository';
import { ChallengeRepository } from '../repositories/ChallengeRepository';
import { OdysseyRepository } from '../repositories/OdysseyRepository';
import logger from './logger';

/**
 * Helper utility for emitting achievement events from business logic
 */
export class AchievementHelper {
  
  /**
   * Emit a post-related achievement event
   */
  public static emitPostEvent(
    trigger: AchievementTrigger.POST_CREATED | AchievementTrigger.POST_LIKE_RECEIVED | AchievementTrigger.POST_COMMENT_RECEIVED,
    userId: string,
    userType: string,
    metadata?: {
      postId?: string;
      topic?: string;
      hasImages?: boolean;
      hasVideo?: boolean;
      likerId?: string;
      commenterId?: string;
      userPostCount?: number;
      todayPostCount?: number;
      postLikeCount?: number;
      postCommentCount?: number;
      totalLikesReceived?: number;
      totalCommentsReceived?: number;
      [key: string]: any;
    }
  ): void {
    AchievementEngine.getInstance().emitEvent({
      userId,
      userType,
      trigger,
      metadata
    });
  }

  /**
   * Emit a story-related achievement event
   */
  public static emitStoryEvent(
    trigger: AchievementTrigger.STORY_CREATED | AchievementTrigger.STORY_VIEW_RECEIVED | AchievementTrigger.STORY_LIKE_RECEIVED,
    userId: string,
    userType: string,
    metadata?: {
      storyId?: string;
      mediaType?: string;
      hasText?: boolean;
      viewerId?: string;
      likerId?: string;
      userStoryCount?: number;
      storyViewCount?: number;
      storyLikeCount?: number;
      totalViewsReceived?: number;
      totalStoryLikesReceived?: number;
      [key: string]: any;
    }
  ): void {
    AchievementEngine.getInstance().emitEvent({
      userId,
      userType,
      trigger,
      metadata
    });
  }

  /**
   * Emit a challenge-related achievement event
   */
  public static emitChallengeEvent(
    trigger: AchievementTrigger.CHALLENGE_CREATED | AchievementTrigger.CHALLENGE_ACCEPTED | AchievementTrigger.CHALLENGE_WON,
    userId: string,
    userType: string,
    metadata?: {
      challengeId?: string;
      opponentId?: string;
      accepterId?: string;
      score?: number;
      accuracy?: number;
      subject?: string;
      topic?: string;
      difficulty?: string;
      userChallengeCount?: number;
      totalChallengesAccepted?: number;
      totalChallengesWon?: number;
      [key: string]: any;
    }
  ): void {
    AchievementEngine.getInstance().emitEvent({
      userId,
      userType,
      trigger,
      metadata
    });
  }

  /**
   * Emit a game-related achievement event
   */
  public static emitGameEvent(
    trigger: AchievementTrigger.GAME_CREATED | AchievementTrigger.GAME_COMPLETED | AchievementTrigger.CHAPTER_COMPLETED | AchievementTrigger.BOSS_DEFEATED,
    userId: string,
    userType: string,
    metadata?: {
      gameId?: string;
      chapterId?: string;
      bossId?: string;
      score?: number;
      accuracy?: number;
      subject?: string;
      topic?: string;
      difficulty?: string;
      timeSpent?: number;
      attempts?: number;
      totalGamesCreated?: number;
      totalGamesCompleted?: number;
      totalChaptersCompleted?: number;
      totalBossesDefeated?: number;
      [key: string]: any;
    }
  ): void {
    AchievementEngine.getInstance().emitEvent({
      userId,
      userType,
      trigger,
      metadata
    });
  }
  public static emitEvent(eventData: AchievementEventData): void {
    try {
      AchievementEngine.getInstance().emitEvent(eventData);
    } catch (error) {
      logger.error('[AchievementHelper] Error emitting achievement event', {
        error: error instanceof Error ? error.message : error,
        eventData
      });
    }
  }

  /**
   * Batch emit multiple events (useful for complex operations)
   */
  public static emitBatchEvents(events: AchievementEventData[]): void {
    events.forEach(eventData => {
      this.emitEvent(eventData);
    });
  }
}

/**
 * Specialized class for checking and emitting post-related achievements
 * Focus: Engagement received on user's content
 */
export class PostAchievementChecker {
  private postRepository: PostRepository;
  private commentRepository: CommentRepository;
  private likeRepository: LikeRepository;
  private followRepository: FollowRepository;

  constructor() {
    this.postRepository = new PostRepository();
    this.commentRepository = new CommentRepository();
    this.likeRepository = new LikeRepository();
    this.followRepository = new FollowRepository();
  }

  /**
   * Resolve keycloakId to user.id for achievement operations
   */
  private async resolveKeycloakIdToUserId(keycloakId: string): Promise<string | null> {
    try {
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        logger.warn('[PostAchievementChecker] User not found for keycloakId', { keycloakId });
        return null;
      }

      return user.id; // Return the database user.id
    } catch (error) {
      logger.error('[PostAchievementChecker] Error resolving keycloakId to userId', {
        error: error instanceof Error ? error.message : error,
        keycloakId
      });
      return null;
    }
  }

  /**
   * Get profile ID from user ID for database operations that need profile ID
   */
  private async getUserProfileId(userId: string): Promise<string | null> {
    try {
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const studentProfileRepository = new StudentProfileRepository();
      
      const profile = await studentProfileRepository.findByUserId(userId);
      if (!profile) {
        logger.warn('[PostAchievementChecker] Profile not found for userId', { userId });
        return null;
      }

      return profile.id;
    } catch (error) {
      logger.error('[PostAchievementChecker] Error getting profile ID', {
        error: error instanceof Error ? error.message : error,
        userId
      });
      return null;
    }
  }

  /**
   * Check and emit achievement when a post is created
   */
  public async checkPostCreated(keycloakId: string, postId: string, postData?: {
    content?: string;
    hasImages?: boolean;
    hasVideo?: boolean;
  }): Promise<void> {
    try {
      logger.info('[PostAchievementChecker] Checking POST_CREATED achievements', {
        keycloakId,
        postId,
        postData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[PostAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[PostAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get additional post statistics for metadata using profileId
      const userPostCount = await this.postRepository.getUserPostCount(profileId);
      const todayPostCount = await this.postRepository.getUserPostCountToday(profileId);

      const metadata = {
        postId,
        hasImages: postData?.hasImages || false,
        hasVideo: postData?.hasVideo || false,
        userPostCount,
        todayPostCount,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitPostEvent(
        AchievementTrigger.POST_CREATED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[PostAchievementChecker] POST_CREATED event emitted', {
        keycloakId,
        userId,
        postId,
        metadata
      });

    } catch (error) {
      logger.error('[PostAchievementChecker] Error checking POST_CREATED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        postId
      });
    }
  }

  /**
   * Check and emit achievement when a post is liked
   */
  public async checkPostLiked(likerKeycloakId: string, postId: string, postOwnerKeycloakId: string): Promise<void> {
    try {
      logger.info('[PostAchievementChecker] Checking POST_LIKE_RECEIVED achievements', {
        likerKeycloakId,
        postId,
        postOwnerKeycloakId
      });

      // Only check achievement for post owner receiving engagement
      await this.checkPostLikeReceived(postOwnerKeycloakId, postId, likerKeycloakId);

      logger.info('[PostAchievementChecker] POST_LIKE_RECEIVED events emitted', {
        likerKeycloakId,
        postOwnerKeycloakId,
        postId
      });

    } catch (error) {
      logger.error('[PostAchievementChecker] Error checking POST_LIKE_RECEIVED achievements', {
        error: error instanceof Error ? error.message : error,
        likerKeycloakId,
        postId,
        postOwnerKeycloakId
      });
    }
  }

  /**
   * Check achievement for post owner when their post receives a like
   */
  private async checkPostLikeReceived(postOwnerKeycloakId: string, postId: string, likerKeycloakId: string): Promise<void> {
    try {
      // Resolve keycloakIds to user.ids and get profile IDs for database operations
      const postOwnerUserId = await this.resolveKeycloakIdToUserId(postOwnerKeycloakId);
      const likerUserId = await this.resolveKeycloakIdToUserId(likerKeycloakId);
      
      if (!postOwnerUserId || !likerUserId) {
        logger.warn('[PostAchievementChecker] Could not resolve keycloakIds for like received check', { 
          postOwnerKeycloakId, 
          likerKeycloakId 
        });
        return;
      }

      const postOwnerProfileId = await this.getUserProfileId(postOwnerUserId);

      // Get post details and like statistics using profileId
      if (!postOwnerProfileId) {
        logger.warn('[PostAchievementChecker] Could not get postOwner profile ID', { postOwnerUserId });
        return;
      }

      const postLikeCount = await this.likeRepository.getPostLikeCount(postId);
      const ownerTotalLikesReceived = await this.likeRepository.getUserReceivedLikesCount(postOwnerProfileId);

      const metadata = {
        postId,
        likerId: likerKeycloakId,
        postLikeCount,
        totalLikesReceived: ownerTotalLikesReceived,
        timestamp: new Date()
      };

      // Emit achievement for receiving like using user.id
      AchievementHelper.emitPostEvent(
        AchievementTrigger.POST_LIKE_RECEIVED,
        postOwnerUserId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[PostAchievementChecker] POST_LIKE_RECEIVED event emitted', {
        postOwnerKeycloakId,
        postId,
        likerKeycloakId,
        metadata
      });

    } catch (error) {
      logger.error('[PostAchievementChecker] Error checking post like received', {
        error: error instanceof Error ? error.message : error,
        postOwnerKeycloakId,
        postId
      });
    }
  }

  /**
   * Check and emit achievement when a post is commented on (focus on post owner receiving engagement)
   */
  public async checkPostCommented(commenterKeycloakId: string, postId: string, postOwnerKeycloakId: string, commentData?: {
    content?: string;
    isFirstComment?: boolean;
  }): Promise<void> {
    try {
      logger.info('[PostAchievementChecker] Checking POST_COMMENT_RECEIVED achievements', {
        commenterKeycloakId,
        postId,
        postOwnerKeycloakId,
        isFirstComment: commentData?.isFirstComment
      });

      // Only check achievement for post owner receiving engagement
      await this.checkPostCommentReceived(postOwnerKeycloakId, postId, commenterKeycloakId);

      logger.info('[PostAchievementChecker] POST_COMMENT_RECEIVED events emitted', {
        commenterKeycloakId,
        postOwnerKeycloakId,
        postId
      });

    } catch (error) {
      logger.error('[PostAchievementChecker] Error checking POST_COMMENT_RECEIVED achievements', {
        error: error instanceof Error ? error.message : error,
        commenterKeycloakId,
        postId,
        postOwnerKeycloakId
      });
    }
  }

  /**
   * Check achievement for post owner when their post receives a comment
   */
  public async checkPostCommentReceived(postOwnerKeycloakId: string, postId: string, commenterKeycloakId: string): Promise<void> {
    try {
      // Resolve keycloakId to user.id and get profile ID for database operations
      const postOwnerUserId = await this.resolveKeycloakIdToUserId(postOwnerKeycloakId);
      
      if (!postOwnerUserId) {
        logger.warn('[PostAchievementChecker] Could not resolve postOwner keycloakId', { postOwnerKeycloakId });
        return;
      }

      const postOwnerProfileId = await this.getUserProfileId(postOwnerUserId);
      
      if (!postOwnerProfileId) {
        logger.warn('[PostAchievementChecker] Could not resolve postOwner keycloakId', { postOwnerKeycloakId });
        return;
      }

      // Get post details and comment statistics using profileId
      const postCommentCount = await this.commentRepository.getPostCommentCount(postId);
      const ownerTotalCommentsReceived = await this.commentRepository.getUserReceivedCommentsCount(postOwnerProfileId);

      const metadata = {
        postId,
        commenterId: commenterKeycloakId,
        postCommentCount,
        totalCommentsReceived: ownerTotalCommentsReceived,
        timestamp: new Date()
      };

      // Emit achievement for receiving comment using user.id
      AchievementHelper.emitPostEvent(
        AchievementTrigger.POST_COMMENT_RECEIVED,
        postOwnerUserId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[PostAchievementChecker] POST_COMMENT_RECEIVED event emitted', {
        postOwnerKeycloakId,
        postId,
        commenterKeycloakId,
        metadata
      });

    } catch (error) {
      logger.error('[PostAchievementChecker] Error checking POST_COMMENT_RECEIVED achievements', {
        error: error instanceof Error ? error.message : error,
        postOwnerKeycloakId,
        postId,
        commenterKeycloakId
      });
    }
  }

  /**
   * Comprehensive post interaction check (call this after any post interaction)
   */
  public async checkPostInteraction(
    interactionType: 'create' | 'like' | 'comment',
    keycloakId: string,
    postId: string,
    additionalData?: {
      postOwnerKeycloakId?: string;
      content?: string;
      hasImages?: boolean;
      hasVideo?: boolean;
      isFirstComment?: boolean;
    }
  ): Promise<void> {
    try {
      switch (interactionType) {
        case 'create':
          await this.checkPostCreated(keycloakId, postId, {
            content: additionalData?.content,
            hasImages: additionalData?.hasImages,
            hasVideo: additionalData?.hasVideo
          });
          break;

        case 'like':
          if (additionalData?.postOwnerKeycloakId) {
            await this.checkPostLiked(keycloakId, postId, additionalData.postOwnerKeycloakId);
          }
          break;

        case 'comment':
          if (additionalData?.postOwnerKeycloakId) {
            await this.checkPostCommented(keycloakId, postId, additionalData.postOwnerKeycloakId, {
              content: additionalData.content,
              isFirstComment: additionalData.isFirstComment
            });
          }
          break;

        default:
          logger.warn('[PostAchievementChecker] Unknown interaction type', { interactionType });
      }
    } catch (error) {
      logger.error('[PostAchievementChecker] Error in comprehensive post interaction check', {
        error: error instanceof Error ? error.message : error,
        interactionType,
        keycloakId,
        postId
      });
    }
  }

  /**
   * Batch check multiple post interactions (useful for bulk operations)
   */
  public async checkBatchPostInteractions(interactions: Array<{
    type: 'create' | 'like' | 'comment';
    keycloakId: string;
    postId: string;
    additionalData?: any;
  }>): Promise<void> {
    const promises = interactions.map(interaction =>
      this.checkPostInteraction(
        interaction.type,
        interaction.keycloakId,
        interaction.postId,
        interaction.additionalData
      )
    );

    try {
      await Promise.allSettled(promises);
      logger.info('[PostAchievementChecker] Batch post interactions processed', {
        count: interactions.length
      });
    } catch (error) {
      logger.error('[PostAchievementChecker] Error in batch post interactions', {
        error: error instanceof Error ? error.message : error,
        count: interactions.length
      });
    }
  }
}

/**
 * Specialized class for checking and emitting story-related achievements
 * Focus: Engagement received on user's stories
 */
export class StoryAchievementChecker {
  private storyRepository: StoryRepository;
  private likeRepository: LikeRepository;
  private followRepository: FollowRepository;

  constructor() {
    this.storyRepository = new StoryRepository();
    this.likeRepository = new LikeRepository();
    this.followRepository = new FollowRepository();
  }

  /**
   * Resolve keycloakId to user.id for achievement operations
   */
  private async resolveKeycloakIdToUserId(keycloakId: string): Promise<string | null> {
    try {
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        logger.warn('[StoryAchievementChecker] User not found for keycloakId', { keycloakId });
        return null;
      }

      return user.id; // Return the database user.id
    } catch (error) {
      logger.error('[StoryAchievementChecker] Error resolving keycloakId to userId', {
        error: error instanceof Error ? error.message : error,
        keycloakId
      });
      return null;
    }
  }

  /**
   * Get profile ID from user ID for database operations that need profile ID
   */
  private async getUserProfileId(userId: string): Promise<string | null> {
    try {
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const studentProfileRepository = new StudentProfileRepository();
      
      const profile = await studentProfileRepository.findByUserId(userId);
      if (!profile) {
        logger.warn('[StoryAchievementChecker] Profile not found for userId', { userId });
        return null;
      }

      return profile.id;
    } catch (error) {
      logger.error('[StoryAchievementChecker] Error getting profile ID', {
        error: error instanceof Error ? error.message : error,
        userId
      });
      return null;
    }
  }

  /**
   * Check and emit achievement when a story is created
   */
  public async checkStoryCreated(keycloakId: string, storyId: string, storyData?: {
    mediaType?: string;
    hasText?: boolean;
  }): Promise<void> {
    try {
      logger.info('[StoryAchievementChecker] Checking STORY_CREATED achievements', {
        keycloakId,
        storyId,
        storyData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[StoryAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[StoryAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get additional story statistics for metadata using profileId
      const userStoryCount = await this.storyRepository.getUserStoryCount(profileId);

      const metadata = {
        storyId,
        mediaType: storyData?.mediaType || 'unknown',
        hasText: storyData?.hasText || false,
        userStoryCount,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitStoryEvent(
        AchievementTrigger.STORY_CREATED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[StoryAchievementChecker] STORY_CREATED event emitted', {
        keycloakId,
        userId,
        storyId,
        metadata
      });

    } catch (error) {
      logger.error('[StoryAchievementChecker] Error checking STORY_CREATED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        storyId
      });
    }
  }

  /**
   * Check and emit achievement when a story is viewed (focus on story owner receiving engagement)
   */
  public async checkStoryViewed(viewerKeycloakId: string, storyId: string, storyOwnerKeycloakId: string): Promise<void> {
    try {
      logger.info('[StoryAchievementChecker] Checking STORY_VIEW_RECEIVED achievements', {
        viewerKeycloakId,
        storyId,
        storyOwnerKeycloakId
      });

      // Only check achievement for story owner receiving engagement
      await this.checkStoryViewReceived(storyOwnerKeycloakId, storyId, viewerKeycloakId);

      logger.info('[StoryAchievementChecker] STORY_VIEW_RECEIVED events emitted', {
        viewerKeycloakId,
        storyOwnerKeycloakId,
        storyId
      });

    } catch (error) {
      logger.error('[StoryAchievementChecker] Error checking STORY_VIEW_RECEIVED achievements', {
        error: error instanceof Error ? error.message : error,
        viewerKeycloakId,
        storyId,
        storyOwnerKeycloakId
      });
    }
  }

  /**
   * Check and emit achievement when a story is liked (focus on story owner receiving engagement)
   */
  public async checkStoryLiked(likerKeycloakId: string, storyId: string, storyOwnerKeycloakId: string): Promise<void> {
    try {
      logger.info('[StoryAchievementChecker] Checking STORY_LIKE_RECEIVED achievements', {
        likerKeycloakId,
        storyId,
        storyOwnerKeycloakId
      });

      // Only check achievement for story owner receiving engagement
      await this.checkStoryLikeReceived(storyOwnerKeycloakId, storyId, likerKeycloakId);

      logger.info('[StoryAchievementChecker] STORY_LIKE_RECEIVED events emitted', {
        likerKeycloakId,
        storyOwnerKeycloakId,
        storyId
      });

    } catch (error) {
      logger.error('[StoryAchievementChecker] Error checking STORY_LIKE_RECEIVED achievements', {
        error: error instanceof Error ? error.message : error,
        likerKeycloakId,
        storyId,
        storyOwnerKeycloakId
      });
    }
  }

  /**
   * Check achievement for story owner when their story receives a view
   */
  private async checkStoryViewReceived(storyOwnerKeycloakId: string, storyId: string, viewerKeycloakId: string): Promise<void> {
    try {
      // Resolve keycloakIds to user.ids and get profile IDs for database operations
      const storyOwnerUserId = await this.resolveKeycloakIdToUserId(storyOwnerKeycloakId);
      
      if (!storyOwnerUserId) {
        logger.warn('[StoryAchievementChecker] Could not resolve storyOwner keycloakId', { storyOwnerKeycloakId });
        return;
      }

      const storyOwnerProfileId = await this.getUserProfileId(storyOwnerUserId);

      // Get story details and view statistics using profileId
      if (!storyOwnerProfileId) {
        logger.warn('[StoryAchievementChecker] Could not get storyOwner profile ID', { storyOwnerUserId });
        return;
      }

      const storyViewCount = await this.storyRepository.getStoryViewCount(storyId);
      const ownerTotalViewsReceived = await this.storyRepository.getUserReceivedViewsCount(storyOwnerProfileId);

      const metadata = {
        storyId,
        viewerId: viewerKeycloakId,
        storyViewCount,
        totalViewsReceived: ownerTotalViewsReceived,
        timestamp: new Date()
      };

      // Emit achievement for receiving view using user.id
      AchievementHelper.emitStoryEvent(
        AchievementTrigger.STORY_VIEW_RECEIVED,
        storyOwnerUserId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[StoryAchievementChecker] STORY_VIEW_RECEIVED event emitted', {
        storyOwnerKeycloakId,
        storyId,
        viewerKeycloakId,
        metadata
      });

    } catch (error) {
      logger.error('[StoryAchievementChecker] Error checking story view received', {
        error: error instanceof Error ? error.message : error,
        storyOwnerKeycloakId,
        storyId
      });
    }
  }

  /**
   * Check achievement for story owner when their story receives a like
   */
  private async checkStoryLikeReceived(storyOwnerKeycloakId: string, storyId: string, likerKeycloakId: string): Promise<void> {
    try {
      // Resolve keycloakIds to user.ids and get profile IDs for database operations
      const storyOwnerUserId = await this.resolveKeycloakIdToUserId(storyOwnerKeycloakId);
      
      if (!storyOwnerUserId) {
        logger.warn('[StoryAchievementChecker] Could not resolve storyOwner keycloakId', { storyOwnerKeycloakId });
        return;
      }

      const storyOwnerProfileId = await this.getUserProfileId(storyOwnerUserId);

      // Get story details and like statistics using profileId
      if (!storyOwnerProfileId) {
        logger.warn('[StoryAchievementChecker] Could not get storyOwner profile ID', { storyOwnerUserId });
        return;
      }

      const storyLikeCount = await this.likeRepository.getStoryLikeCount(storyId);
      const ownerTotalStoryLikesReceived = await this.likeRepository.getUserReceivedStoryLikesCount(storyOwnerProfileId);

      const metadata = {
        storyId,
        likerId: likerKeycloakId,
        storyLikeCount,
        totalStoryLikesReceived: ownerTotalStoryLikesReceived,
        timestamp: new Date()
      };

      // Emit achievement for receiving like using user.id
      AchievementHelper.emitStoryEvent(
        AchievementTrigger.STORY_LIKE_RECEIVED,
        storyOwnerUserId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[StoryAchievementChecker] STORY_LIKE_RECEIVED event emitted', {
        storyOwnerKeycloakId,
        storyId,
        likerKeycloakId,
        metadata
      });

    } catch (error) {
      logger.error('[StoryAchievementChecker] Error checking story like received', {
        error: error instanceof Error ? error.message : error,
        storyOwnerKeycloakId,
        storyId
      });
    }
  }

  /**
   * Comprehensive story interaction check (call this after any story interaction)
   */
  public async checkStoryInteraction(
    interactionType: 'create' | 'view' | 'like',
    keycloakId: string,
    storyId: string,
    additionalData?: {
      storyOwnerKeycloakId?: string;
      mediaType?: string;
      hasText?: boolean;
    }
  ): Promise<void> {
    try {
      switch (interactionType) {
        case 'create':
          await this.checkStoryCreated(keycloakId, storyId, {
            mediaType: additionalData?.mediaType,
            hasText: additionalData?.hasText
          });
          break;

        case 'view':
          if (additionalData?.storyOwnerKeycloakId) {
            await this.checkStoryViewed(keycloakId, storyId, additionalData.storyOwnerKeycloakId);
          }
          break;

        case 'like':
          if (additionalData?.storyOwnerKeycloakId) {
            await this.checkStoryLiked(keycloakId, storyId, additionalData.storyOwnerKeycloakId);
          }
          break;

        default:
          logger.warn('[StoryAchievementChecker] Unknown interaction type', { interactionType });
      }
    } catch (error) {
      logger.error('[StoryAchievementChecker] Error in comprehensive story interaction check', {
        error: error instanceof Error ? error.message : error,
        interactionType,
        keycloakId,
        storyId
      });
    }
  }

  /**
   * Batch check multiple story interactions (useful for bulk operations)
   */
  public async checkBatchStoryInteractions(interactions: Array<{
    type: 'create' | 'view' | 'like';
    keycloakId: string;
    storyId: string;
    additionalData?: any;
  }>): Promise<void> {
    const promises = interactions.map(interaction =>
      this.checkStoryInteraction(
        interaction.type,
        interaction.keycloakId,
        interaction.storyId,
        interaction.additionalData
      )
    );

    try {
      await Promise.allSettled(promises);
      logger.info('[StoryAchievementChecker] Batch story interactions processed', {
        count: interactions.length
      });
    } catch (error) {
      logger.error('[StoryAchievementChecker] Error in batch story interactions', {
        error: error instanceof Error ? error.message : error,
        count: interactions.length
      });
    }
  }
}

/**
 * Specialized class for checking and emitting challenge-related achievements
 * Focus: Challenge creation and engagement received
 */
export class ChallengeAchievementChecker {
  private challengeRepository: ChallengeRepository;
  private followRepository: FollowRepository;

  constructor() {
    this.challengeRepository = new ChallengeRepository();
    this.followRepository = new FollowRepository();
  }

  /**
   * Resolve keycloakId to user.id for achievement operations
   */
  private async resolveKeycloakIdToUserId(keycloakId: string): Promise<string | null> {
    try {
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        logger.warn('[ChallengeAchievementChecker] User not found for keycloakId', { keycloakId });
        return null;
      }

      return user.id; // Return the database user.id
    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error resolving keycloakId to userId', {
        error: error instanceof Error ? error.message : error,
        keycloakId
      });
      return null;
    }
  }

  /**
   * Get profile ID from user ID for database operations that need profile ID
   */
  private async getUserProfileId(userId: string): Promise<string | null> {
    try {
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const studentProfileRepository = new StudentProfileRepository();
      
      const profile = await studentProfileRepository.findByUserId(userId);
      if (!profile) {
        logger.warn('[ChallengeAchievementChecker] Profile not found for userId', { userId });
        return null;
      }

      return profile.id;
    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error getting profile ID', {
        error: error instanceof Error ? error.message : error,
        userId
      });
      return null;
    }
  }

  /**
   * Check and emit achievement when a challenge is created
   */
  public async checkChallengeCreated(keycloakId: string, challengeId: string, challengeData?: {
    subject?: string;
    topic?: string;
    difficulty?: string;
    opponentId?: string;
  }): Promise<void> {
    try {
      logger.info('[ChallengeAchievementChecker] Checking CHALLENGE_CREATED achievements', {
        keycloakId,
        challengeId,
        challengeData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[ChallengeAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[ChallengeAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get additional challenge statistics for metadata using profileId
      const userChallengeCount = await this.challengeRepository.getUserChallengeCount(profileId);

      const metadata = {
        challengeId,
        subject: challengeData?.subject || 'unknown',
        topic: challengeData?.topic || 'unknown',
        difficulty: challengeData?.difficulty || 'medium',
        opponentId: challengeData?.opponentId,
        userChallengeCount,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitChallengeEvent(
        AchievementTrigger.CHALLENGE_CREATED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[ChallengeAchievementChecker] CHALLENGE_CREATED event emitted', {
        keycloakId,
        userId,
        challengeId,
        metadata
      });

    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error checking CHALLENGE_CREATED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        challengeId
      });
    }
  }

  /**
   * Check and emit achievement when a challenge is accepted (focus on challenge creator receiving engagement)
   */
  public async checkChallengeAccepted(accepterKeycloakId: string, challengeId: string, challengeCreatorKeycloakId: string): Promise<void> {
    try {
      logger.info('[ChallengeAchievementChecker] Checking CHALLENGE_ACCEPTED achievements', {
        accepterKeycloakId,
        challengeId,
        challengeCreatorKeycloakId
      });

      // Only check achievement for challenge creator receiving engagement
      await this.checkChallengeAcceptanceReceived(challengeCreatorKeycloakId, challengeId, accepterKeycloakId);

      logger.info('[ChallengeAchievementChecker] CHALLENGE_ACCEPTED events emitted', {
        accepterKeycloakId,
        challengeCreatorKeycloakId,
        challengeId
      });

    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error checking CHALLENGE_ACCEPTED achievements', {
        error: error instanceof Error ? error.message : error,
        accepterKeycloakId,
        challengeId,
        challengeCreatorKeycloakId
      });
    }
  }

  /**
   * Check achievement for challenge creator when their challenge is accepted
   */
  private async checkChallengeAcceptanceReceived(challengeCreatorKeycloakId: string, challengeId: string, accepterKeycloakId: string): Promise<void> {
    try {
      // Resolve keycloakIds to user.ids and get profile IDs for database operations
      const challengeCreatorUserId = await this.resolveKeycloakIdToUserId(challengeCreatorKeycloakId);
      
      if (!challengeCreatorUserId) {
        logger.warn('[ChallengeAchievementChecker] Could not resolve challengeCreator keycloakId', { challengeCreatorKeycloakId });
        return;
      }

      const challengeCreatorProfileId = await this.getUserProfileId(challengeCreatorUserId);

      // Get challenge details and acceptance statistics using profileId
      if (!challengeCreatorProfileId) {
        logger.warn('[ChallengeAchievementChecker] Could not get challengeCreator profile ID', { challengeCreatorUserId });
        return;
      }

      const creatorTotalChallengesAccepted = await this.challengeRepository.getUserChallengesAcceptedCount(challengeCreatorProfileId);

      const metadata = {
        challengeId,
        accepterId: accepterKeycloakId,
        totalChallengesAccepted: creatorTotalChallengesAccepted,
        timestamp: new Date()
      };

      // Emit achievement for receiving challenge acceptance using user.id
      AchievementHelper.emitChallengeEvent(
        AchievementTrigger.CHALLENGE_ACCEPTED,
        challengeCreatorUserId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[ChallengeAchievementChecker] CHALLENGE_ACCEPTED event emitted', {
        challengeCreatorKeycloakId,
        challengeId,
        accepterKeycloakId,
        metadata
      });

    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error checking challenge acceptance received', {
        error: error instanceof Error ? error.message : error,
        challengeCreatorKeycloakId,
        challengeId
      });
    }
  }

  /**
   * Check and emit achievement when a challenge is won
   */
  public async checkChallengeWon(winnerKeycloakId: string, challengeId: string, challengeData?: {
    score?: number;
    accuracy?: number;
    subject?: string;
    topic?: string;
    difficulty?: string;
  }): Promise<void> {
    try {
      logger.info('[ChallengeAchievementChecker] Checking CHALLENGE_WON achievements', {
        winnerKeycloakId,
        challengeId,
        challengeData
      });

      // Resolve keycloakId to user.id for achievement storage
      const winnerUserId = await this.resolveKeycloakIdToUserId(winnerKeycloakId);
      if (!winnerUserId) {
        logger.warn('[ChallengeAchievementChecker] Could not resolve winner keycloakId to userId', { winnerKeycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const winnerProfileId = await this.getUserProfileId(winnerUserId);
      if (!winnerProfileId) {
        logger.warn('[ChallengeAchievementChecker] Could not get winner profile ID', { winnerUserId });
        return;
      }

      // Get winner's statistics for metadata using profileId
      const totalChallengesWon = await this.challengeRepository.getUserWinCount(winnerProfileId);

      const metadata = {
        challengeId,
        score: challengeData?.score || 0,
        accuracy: challengeData?.accuracy || 0,
        subject: challengeData?.subject || 'unknown',
        topic: challengeData?.topic || 'unknown',
        difficulty: challengeData?.difficulty || 'medium',
        totalChallengesWon,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitChallengeEvent(
        AchievementTrigger.CHALLENGE_WON,
        winnerUserId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[ChallengeAchievementChecker] CHALLENGE_WON event emitted', {
        winnerKeycloakId,
        winnerUserId,
        challengeId,
        metadata
      });

    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error checking CHALLENGE_WON achievements', {
        error: error instanceof Error ? error.message : error,
        winnerKeycloakId,
        challengeId
      });
    }
  }

  /**
   * Comprehensive challenge interaction check (call this after any challenge interaction)
   */
  public async checkChallengeInteraction(
    interactionType: 'create' | 'accept' | 'win',
    keycloakId: string,
    challengeId: string,
    additionalData?: {
      challengeCreatorKeycloakId?: string;
      subject?: string;
      topic?: string;
      difficulty?: string;
      opponentId?: string;
      score?: number;
      accuracy?: number;
    }
  ): Promise<void> {
    try {
      switch (interactionType) {
        case 'create':
          await this.checkChallengeCreated(keycloakId, challengeId, {
            subject: additionalData?.subject,
            topic: additionalData?.topic,
            difficulty: additionalData?.difficulty,
            opponentId: additionalData?.opponentId
          });
          break;

        case 'accept':
          if (additionalData?.challengeCreatorKeycloakId) {
            await this.checkChallengeAccepted(keycloakId, challengeId, additionalData.challengeCreatorKeycloakId);
          }
          break;

        case 'win':
          await this.checkChallengeWon(keycloakId, challengeId, {
            score: additionalData?.score,
            accuracy: additionalData?.accuracy,
            subject: additionalData?.subject,
            topic: additionalData?.topic,
            difficulty: additionalData?.difficulty
          });
          break;

        default:
          logger.warn('[ChallengeAchievementChecker] Unknown interaction type', { interactionType });
      }
    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error in comprehensive challenge interaction check', {
        error: error instanceof Error ? error.message : error,
        interactionType,
        keycloakId,
        challengeId
      });
    }
  }

  /**
   * Batch check multiple challenge interactions (useful for bulk operations)
   */
  public async checkBatchChallengeInteractions(interactions: Array<{
    type: 'create' | 'accept' | 'win';
    keycloakId: string;
    challengeId: string;
    additionalData?: any;
  }>): Promise<void> {
    const promises = interactions.map(interaction =>
      this.checkChallengeInteraction(
        interaction.type,
        interaction.keycloakId,
        interaction.challengeId,
        interaction.additionalData
      )
    );

    try {
      await Promise.allSettled(promises);
      logger.info('[ChallengeAchievementChecker] Batch challenge interactions processed', {
        count: interactions.length
      });
    } catch (error) {
      logger.error('[ChallengeAchievementChecker] Error in batch challenge interactions', {
        error: error instanceof Error ? error.message : error,
        count: interactions.length
      });
    }
  }
}

/**
 * Specialized class for checking and emitting game-related achievements
 * Focus: Game creation, completion, and progress milestones
 */
export class GameAchievementChecker {
  private odysseyRepository: OdysseyRepository;

  constructor() {
    this.odysseyRepository = new OdysseyRepository();
  }

  /**
   * Resolve keycloakId to user.id for achievement operations
   */
  private async resolveKeycloakIdToUserId(keycloakId: string): Promise<string | null> {
    try {
      const { UserRepository } = await import('../repositories/UserRepository');
      const userRepository = new UserRepository();
      
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        logger.warn('[GameAchievementChecker] User not found for keycloakId', { keycloakId });
        return null;
      }

      return user.id; // Return the database user.id
    } catch (error) {
      logger.error('[GameAchievementChecker] Error resolving keycloakId to userId', {
        error: error instanceof Error ? error.message : error,
        keycloakId
      });
      return null;
    }
  }

  /**
   * Get profile ID from user ID for database operations that need profile ID
   */
  private async getUserProfileId(userId: string): Promise<string | null> {
    try {
      const { StudentProfileRepository } = await import('../repositories/StudentProfileRepository');
      const studentProfileRepository = new StudentProfileRepository();
      
      const profile = await studentProfileRepository.findByUserId(userId);
      if (!profile) {
        logger.warn('[GameAchievementChecker] Profile not found for userId', { userId });
        return null;
      }

      return profile.id;
    } catch (error) {
      logger.error('[GameAchievementChecker] Error getting profile ID', {
        error: error instanceof Error ? error.message : error,
        userId
      });
      return null;
    }
  }

  /**
   * Check and emit achievement when a game is created/started
   */
  public async checkGameCreated(keycloakId: string, gameId: string, gameData?: {
    subject?: string;
    topic?: string;
    difficulty?: string;
  }): Promise<void> {
    try {
      logger.info('[GameAchievementChecker] Checking GAME_CREATED achievements', {
        keycloakId,
        gameId,
        gameData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[GameAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[GameAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get additional game statistics for metadata using profileId
      const userGameCount = await this.odysseyRepository.getUserGameCount(profileId);

      const metadata = {
        gameId,
        subject: gameData?.subject || 'unknown',
        topic: gameData?.topic || 'unknown',
        difficulty: gameData?.difficulty || 'medium',
        totalGamesCreated: userGameCount,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitGameEvent(
        AchievementTrigger.GAME_CREATED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[GameAchievementChecker] GAME_CREATED event emitted', {
        keycloakId,
        userId,
        gameId,
        metadata
      });

    } catch (error) {
      logger.error('[GameAchievementChecker] Error checking GAME_CREATED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        gameId
      });
    }
  }

  /**
   * Check and emit achievement when a game is completed
   */
  public async checkGameCompleted(keycloakId: string, gameId: string, gameData?: {
    score?: number;
    accuracy?: number;
    timeSpent?: number;
    subject?: string;
    topic?: string;
    difficulty?: string;
  }): Promise<void> {
    try {
      logger.info('[GameAchievementChecker] Checking GAME_COMPLETED achievements', {
        keycloakId,
        gameId,
        gameData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[GameAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[GameAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get game completion statistics for metadata using profileId
      const totalGamesCompleted = await this.odysseyRepository.getUserCompletedGamesCount(profileId);

      const metadata = {
        gameId,
        score: gameData?.score || 0,
        accuracy: gameData?.accuracy || 0,
        timeSpent: gameData?.timeSpent || 0,
        subject: gameData?.subject || 'unknown',
        topic: gameData?.topic || 'unknown',
        difficulty: gameData?.difficulty || 'medium',
        totalGamesCompleted,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitGameEvent(
        AchievementTrigger.GAME_COMPLETED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[GameAchievementChecker] GAME_COMPLETED event emitted', {
        keycloakId,
        userId,
        gameId,
        metadata
      });

    } catch (error) {
      logger.error('[GameAchievementChecker] Error checking GAME_COMPLETED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        gameId
      });
    }
  }

  /**
   * Check and emit achievement when a chapter is completed
   */
  public async checkChapterCompleted(keycloakId: string, chapterId: string, chapterData?: {
    gameId?: string;
    score?: number;
    accuracy?: number;
    timeSpent?: number;
    subject?: string;
    topic?: string;
    difficulty?: string;
  }): Promise<void> {
    try {
      logger.info('[GameAchievementChecker] Checking CHAPTER_COMPLETED achievements', {
        keycloakId,
        chapterId,
        chapterData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[GameAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[GameAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get chapter completion statistics for metadata using profileId
      const totalChaptersCompleted = await this.odysseyRepository.getUserCompletedChaptersCount(profileId);

      const metadata = {
        chapterId,
        gameId: chapterData?.gameId,
        score: chapterData?.score || 0,
        accuracy: chapterData?.accuracy || 0,
        timeSpent: chapterData?.timeSpent || 0,
        subject: chapterData?.subject || 'unknown',
        topic: chapterData?.topic || 'unknown',
        difficulty: chapterData?.difficulty || 'medium',
        totalChaptersCompleted,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitGameEvent(
        AchievementTrigger.CHAPTER_COMPLETED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[GameAchievementChecker] CHAPTER_COMPLETED event emitted', {
        keycloakId,
        userId,
        chapterId,
        metadata
      });

    } catch (error) {
      logger.error('[GameAchievementChecker] Error checking CHAPTER_COMPLETED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        chapterId
      });
    }
  }

  /**
   * Check and emit achievement when a boss is defeated
   */
  public async checkBossDefeated(keycloakId: string, bossId: string, bossData?: {
    gameId?: string;
    chapterId?: string;
    score?: number;
    accuracy?: number;
    timeSpent?: number;
    attempts?: number;
    subject?: string;
    topic?: string;
    difficulty?: string;
  }): Promise<void> {
    try {
      logger.info('[GameAchievementChecker] Checking BOSS_DEFEATED achievements', {
        keycloakId,
        bossId,
        bossData
      });

      // Resolve keycloakId to user.id for achievement storage
      const userId = await this.resolveKeycloakIdToUserId(keycloakId);
      if (!userId) {
        logger.warn('[GameAchievementChecker] Could not resolve keycloakId to userId', { keycloakId });
        return;
      }

      // Get profile ID for database operations that need it
      const profileId = await this.getUserProfileId(userId);
      if (!profileId) {
        logger.warn('[GameAchievementChecker] Could not get profile ID', { userId });
        return;
      }

      // Get boss defeat statistics for metadata using profileId
      const totalBossesDefeated = await this.odysseyRepository.getUserBossesDefeatedCount(profileId);

      const metadata = {
        bossId,
        gameId: bossData?.gameId,
        chapterId: bossData?.chapterId,
        score: bossData?.score || 0,
        accuracy: bossData?.accuracy || 0,
        timeSpent: bossData?.timeSpent || 0,
        attempts: bossData?.attempts || 1,
        subject: bossData?.subject || 'unknown',
        topic: bossData?.topic || 'unknown',
        difficulty: bossData?.difficulty || 'medium',
        totalBossesDefeated,
        timestamp: new Date()
      };

      // Emit the achievement event using user.id (database user ID)
      AchievementHelper.emitGameEvent(
        AchievementTrigger.BOSS_DEFEATED,
        userId, // Use database user.id for achievement storage
        'STUDENT',
        metadata
      );

      logger.info('[GameAchievementChecker] BOSS_DEFEATED event emitted', {
        keycloakId,
        userId,
        bossId,
        metadata
      });

    } catch (error) {
      logger.error('[GameAchievementChecker] Error checking BOSS_DEFEATED achievements', {
        error: error instanceof Error ? error.message : error,
        keycloakId,
        bossId
      });
    }
  }

  /**
   * Comprehensive game interaction check (call this after any game interaction)
   */
  public async checkGameInteraction(
    interactionType: 'create' | 'complete' | 'chapter' | 'boss',
    keycloakId: string,
    gameId: string,
    additionalData?: {
      chapterId?: string;
      bossId?: string;
      score?: number;
      accuracy?: number;
      timeSpent?: number;
      attempts?: number;
      subject?: string;
      topic?: string;
      difficulty?: string;
    }
  ): Promise<void> {
    try {
      switch (interactionType) {
        case 'create':
          await this.checkGameCreated(keycloakId, gameId, {
            subject: additionalData?.subject,
            topic: additionalData?.topic,
            difficulty: additionalData?.difficulty
          });
          break;

        case 'complete':
          await this.checkGameCompleted(keycloakId, gameId, {
            score: additionalData?.score,
            accuracy: additionalData?.accuracy,
            timeSpent: additionalData?.timeSpent,
            subject: additionalData?.subject,
            topic: additionalData?.topic,
            difficulty: additionalData?.difficulty
          });
          break;

        case 'chapter':
          if (additionalData?.chapterId) {
            await this.checkChapterCompleted(keycloakId, additionalData.chapterId, {
              gameId,
              score: additionalData?.score,
              accuracy: additionalData?.accuracy,
              timeSpent: additionalData?.timeSpent,
              subject: additionalData?.subject,
              topic: additionalData?.topic,
              difficulty: additionalData?.difficulty
            });
          }
          break;

        case 'boss':
          if (additionalData?.bossId) {
            await this.checkBossDefeated(keycloakId, additionalData.bossId, {
              gameId,
              chapterId: additionalData?.chapterId,
              score: additionalData?.score,
              accuracy: additionalData?.accuracy,
              timeSpent: additionalData?.timeSpent,
              attempts: additionalData?.attempts,
              subject: additionalData?.subject,
              topic: additionalData?.topic,
              difficulty: additionalData?.difficulty
            });
          }
          break;

        default:
          logger.warn('[GameAchievementChecker] Unknown interaction type', { interactionType });
      }
    } catch (error) {
      logger.error('[GameAchievementChecker] Error in comprehensive game interaction check', {
        error: error instanceof Error ? error.message : error,
        interactionType,
        keycloakId,
        gameId
      });
    }
  }

  /**
   * Batch check multiple game interactions (useful for bulk operations)
   */
  public async checkBatchGameInteractions(interactions: Array<{
    type: 'create' | 'complete' | 'chapter' | 'boss';
    keycloakId: string;
    gameId: string;
    additionalData?: any;
  }>): Promise<void> {
    const promises = interactions.map(interaction =>
      this.checkGameInteraction(
        interaction.type,
        interaction.keycloakId,
        interaction.gameId,
        interaction.additionalData
      )
    );

    try {
      await Promise.allSettled(promises);
      logger.info('[GameAchievementChecker] Batch game interactions processed', {
        count: interactions.length
      });
    } catch (error) {
      logger.error('[GameAchievementChecker] Error in batch game interactions', {
        error: error instanceof Error ? error.message : error,
        count: interactions.length
      });
    }
  }
}

export default AchievementHelper;