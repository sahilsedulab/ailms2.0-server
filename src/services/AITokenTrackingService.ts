import { UserType } from '../entities/AiTokenUsage';
import AiTokenUsageRepository from '../repositories/AiTokenUsageRepository';
import logger from '../utils/logger';

export interface TokenUsageData {
  userId: string;
  userType: UserType;
  feature: string;
  tokensUsed: number;
}

/**
 * Global function to track AI token usage
 * This function only validates input and persists the record
 * It does NOT perform AI calls, permission checks, or feature access validation
 * Any failure in tracking is logged without blocking the AI response flow
 */
export async function trackAITokenUsage(data: TokenUsageData): Promise<void> {
  try {
    logger.info('[AI Token Tracking] Attempting to track token usage', {
      userId: data.userId,
      userType: data.userType,
      feature: data.feature,
      tokensUsed: data.tokensUsed
    });

    // Input validation
    if (!data.userId || typeof data.userId !== 'string' || data.userId.trim() === '') {
      throw new Error('Invalid userId: must be a non-empty string');
    }

    if (!Object.values(UserType).includes(data.userType)) {
      throw new Error(`Invalid userType: must be one of ${Object.values(UserType).join(', ')}`);
    }

    if (!data.feature || typeof data.feature !== 'string' || data.feature.trim() === '') {
      throw new Error('Invalid feature: must be a non-empty string');
    }

    if (!Number.isInteger(data.tokensUsed) || data.tokensUsed < 0) {
      throw new Error('Invalid tokensUsed: must be a non-negative integer');
    }

    // Sanitize inputs
    const sanitizedData = {
      userId: data.userId.trim(),
      userType: data.userType,
      feature: data.feature.trim(),
      tokensUsed: data.tokensUsed
    };

    logger.info('[AI Token Tracking] Input validation passed, persisting to database', sanitizedData);

    // Persist the token usage record (append if same user/feature/date exists)
    await AiTokenUsageRepository.createOrAppend(sanitizedData);

    logger.info('[AI Token Tracking] Token usage recorded successfully', {
      userId: sanitizedData.userId,
      userType: sanitizedData.userType,
      feature: sanitizedData.feature,
      tokensUsed: sanitizedData.tokensUsed
    });

  } catch (error: any) {
    // Log the error but don't throw - tracking failures should not block AI responses
    logger.error('[AI Token Tracking] Failed to track token usage', {
      error: error.message,
      data,
      stack: error.stack
    });
  }
}

/**
 * AI Token Tracking Service
 * Provides additional utility methods for token usage analytics
 */
export class AITokenTrackingService {
  /**
   * Get total tokens used by a user
   */
  async getTotalTokensByUser(userId: string): Promise<number> {
    try {
      return await AiTokenUsageRepository.getTotalTokensByUser(userId);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get total tokens by user', {
        error: error.message,
        userId
      });
      return 0;
    }
  }

  /**
   * Get total tokens used by a user for a specific feature
   */
  async getTotalTokensByUserAndFeature(userId: string, feature: string): Promise<number> {
    try {
      return await AiTokenUsageRepository.getTotalTokensByUserAndFeature(userId, feature);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get total tokens by user and feature', {
        error: error.message,
        userId,
        feature
      });
      return 0;
    }
  }

  /**
   * Get token usage history for a user
   */
  async getTokenUsageHistory(userId: string): Promise<any[]> {
    try {
      return await AiTokenUsageRepository.findByUserId(userId);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get token usage history', {
        error: error.message,
        userId
      });
      return [];
    }
  }

  /**
   * Get token usage history for a user and specific feature
   */
  async getTokenUsageHistoryByFeature(userId: string, feature: string): Promise<any[]> {
    try {
      return await AiTokenUsageRepository.findByUserIdAndFeature(userId, feature);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get token usage history by feature', {
        error: error.message,
        userId,
        feature
      });
      return [];
    }
  }

  // Analytics methods for dashboard
  /**
   * Get top users by total token count
   */
  async getTopUsersByTokenCount(limit: number = 10): Promise<Array<{userId: string, userType: string, totalTokens: number}>> {
    try {
      return await AiTokenUsageRepository.getTopUsersByTokenCount(limit);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get top users by token count', {
        error: error.message,
        limit
      });
      return [];
    }
  }

  /**
   * Get token usage statistics by feature
   */
  async getTokenUsageByFeature(): Promise<Array<{feature: string, totalTokens: number, userCount: number}>> {
    try {
      return await AiTokenUsageRepository.getTokenUsageByFeature();
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get token usage by feature', {
        error: error.message
      });
      return [];
    }
  }

  /**
   * Get detailed token usage by user and feature
   */
  async getTokenUsageByUserAndFeature(userId?: string): Promise<Array<{userId: string, userType: string, feature: string, totalTokens: number, usageCount: number}>> {
    try {
      return await AiTokenUsageRepository.getTokenUsageByUserAndFeature(userId);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get token usage by user and feature', {
        error: error.message,
        userId
      });
      return [];
    }
  }

  /**
   * Get top users for a specific feature
   */
  async getTopUsersByFeature(feature: string, limit: number = 10): Promise<Array<{userId: string, userType: string, totalTokens: number, usageCount: number}>> {
    try {
      return await AiTokenUsageRepository.getTopUsersByFeature(feature, limit);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get top users by feature', {
        error: error.message,
        feature,
        limit
      });
      return [];
    }
  }

  /**
   * Get overall token usage statistics
   */
  async getOverallStats(): Promise<{
    totalTokens: number,
    totalUsers: number,
    totalUsages: number,
    averageTokensPerUser: number,
    averageTokensPerUsage: number
  }> {
    try {
      return await AiTokenUsageRepository.getOverallStats();
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get overall stats', {
        error: error.message
      });
      return {
        totalTokens: 0,
        totalUsers: 0,
        totalUsages: 0,
        averageTokensPerUser: 0,
        averageTokensPerUsage: 0
      };
    }
  }

  /**
   * Get token usage by date range
   */
  async getTokenUsageByDateRange(startDate: Date, endDate: Date): Promise<Array<{date: string, totalTokens: number, usageCount: number}>> {
    try {
      return await AiTokenUsageRepository.getTokenUsageByDateRange(startDate, endDate);
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get token usage by date range', {
        error: error.message,
        startDate,
        endDate
      });
      return [];
    }
  }

  /**
   * Get statistics by user type (STUDENT vs FACULTY)
   */
  async getUserTypeStats(): Promise<Array<{userType: string, totalTokens: number, userCount: number, averageTokensPerUser: number}>> {
    try {
      return await AiTokenUsageRepository.getUserTypeStats();
    } catch (error: any) {
      logger.error('[AI Token Tracking] Failed to get user type stats', {
        error: error.message
      });
      return [];
    }
  }
}

export default new AITokenTrackingService();