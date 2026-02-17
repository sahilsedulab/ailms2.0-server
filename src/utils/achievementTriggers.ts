import { AchievementTrigger, AchievementEventData } from '../types/achievement.types';
import AchievementEngine from '../services/AchievementEngine';
import logger from './logger';

/**
 * Achievement trigger helper functions
 * These should be called from business logic when relevant events occur
 */

export class AchievementTriggers {
  
  /**
   * POST TRIGGERS
   */
  
  // Trigger when a user creates a post
  static async triggerPostCreated(userId: string, postId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.POST_CREATED,
        metadata: {
          postId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Post created trigger emitted', { userId, postId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering post created', { error, userId, postId });
    }
  }

  // Trigger when a user's post receives a like
  static async triggerPostLikeReceived(postAuthorId: string, postId: string, likerId: string): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId: postAuthorId, // Achievement goes to post author
        userType: 'student',
        trigger: AchievementTrigger.POST_LIKE_RECEIVED,
        metadata: {
          postId,
          likerId
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Post like received trigger emitted', { postAuthorId, postId, likerId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering post like received', { error, postAuthorId, postId });
    }
  }

  // Trigger when a user's post receives a comment
  static async triggerPostCommentReceived(postAuthorId: string, postId: string, commenterId: string): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId: postAuthorId, // Achievement goes to post author
        userType: 'student',
        trigger: AchievementTrigger.POST_COMMENT_RECEIVED,
        metadata: {
          postId,
          commenterId
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Post comment received trigger emitted', { postAuthorId, postId, commenterId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering post comment received', { error, postAuthorId, postId });
    }
  }

  /**
   * STORY TRIGGERS
   */
  
  // Trigger when a user creates a story
  static async triggerStoryCreated(userId: string, storyId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.STORY_CREATED,
        metadata: {
          storyId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Story created trigger emitted', { userId, storyId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering story created', { error, userId, storyId });
    }
  }

  // Trigger when a user's story receives a view
  static async triggerStoryViewReceived(storyAuthorId: string, storyId: string, viewerId: string): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId: storyAuthorId, // Achievement goes to story author
        userType: 'student',
        trigger: AchievementTrigger.STORY_VIEW_RECEIVED,
        metadata: {
          storyId,
          viewerId
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Story view received trigger emitted', { storyAuthorId, storyId, viewerId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering story view received', { error, storyAuthorId, storyId });
    }
  }

  // Trigger when a user's story receives a like
  static async triggerStoryLikeReceived(storyAuthorId: string, storyId: string, likerId: string): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId: storyAuthorId, // Achievement goes to story author
        userType: 'student',
        trigger: AchievementTrigger.STORY_LIKE_RECEIVED,
        metadata: {
          storyId,
          likerId
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Story like received trigger emitted', { storyAuthorId, storyId, likerId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering story like received', { error, storyAuthorId, storyId });
    }
  }

  /**
   * CHALLENGE TRIGGERS
   */
  
  // Trigger when a user creates a challenge
  static async triggerChallengeCreated(userId: string, challengeId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.CHALLENGE_CREATED,
        metadata: {
          challengeId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Challenge created trigger emitted', { userId, challengeId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering challenge created', { error, userId, challengeId });
    }
  }

  // Trigger when someone accepts a user's challenge
  static async triggerChallengeAccepted(challengeCreatorId: string, challengeId: string, accepterId: string): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId: accepterId, // Achievement goes to the person who accepted the challenge
        userType: 'student',
        trigger: AchievementTrigger.CHALLENGE_ACCEPTED,
        metadata: {
          challengeId,
          challengeCreatorId
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Challenge accepted trigger emitted', { challengeCreatorId, challengeId, accepterId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering challenge accepted', { error, challengeCreatorId, challengeId });
    }
  }

  // Trigger when a user wins a challenge
  static async triggerChallengeWon(winnerId: string, challengeId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId: winnerId,
        userType: 'student',
        trigger: AchievementTrigger.CHALLENGE_WON,
        metadata: {
          challengeId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Challenge won trigger emitted', { winnerId, challengeId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering challenge won', { error, winnerId, challengeId });
    }
  }

  /**
   * GAME TRIGGERS
   */
  
  // Trigger when a user creates a game
  static async triggerGameCreated(userId: string, gameId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.GAME_CREATED,
        metadata: {
          gameId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Game created trigger emitted', { userId, gameId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering game created', { error, userId, gameId });
    }
  }

  // Trigger when a user completes a game
  static async triggerGameCompleted(userId: string, gameId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.GAME_COMPLETED,
        metadata: {
          gameId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Game completed trigger emitted', { userId, gameId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering game completed', { error, userId, gameId });
    }
  }

  // Trigger when a user completes a chapter
  static async triggerChapterCompleted(userId: string, chapterId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.CHAPTER_COMPLETED,
        metadata: {
          chapterId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Chapter completed trigger emitted', { userId, chapterId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering chapter completed', { error, userId, chapterId });
    }
  }

  // Trigger when a user defeats a boss
  static async triggerBossDefeated(userId: string, bossId: string, metadata?: any): Promise<void> {
    try {
      const eventData: AchievementEventData = {
        userId,
        userType: 'student',
        trigger: AchievementTrigger.BOSS_DEFEATED,
        metadata: {
          bossId,
          ...metadata
        }
      };
      
      AchievementEngine.emitEvent(eventData);
      logger.info('[AchievementTriggers] Boss defeated trigger emitted', { userId, bossId });
    } catch (error) {
      logger.error('[AchievementTriggers] Error triggering boss defeated', { error, userId, bossId });
    }
  }

}

export default AchievementTriggers;