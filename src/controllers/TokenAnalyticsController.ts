import { Request, Response } from 'express';
import AITokenTrackingService from '../services/AITokenTrackingService';
import logger from '../utils/logger';
import { param } from '../utils/param';

export class TokenAnalyticsController {
  /**
   * GET /api/token-analytics/overview
   * Get overall token usage statistics
   */
  getOverview = async (req: Request, res: Response): Promise<void> => {
    try {
      logger.info('[Token Analytics] Getting overview statistics');

      const [overallStats, featureStats, userTypeStats] = await Promise.all([
        AITokenTrackingService.getOverallStats(),
        AITokenTrackingService.getTokenUsageByFeature(),
        AITokenTrackingService.getUserTypeStats()
      ]);

      res.json({
        success: true,
        data: {
          overall: overallStats,
          byFeature: featureStats,
          byUserType: userTypeStats
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get overview', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get token usage overview'
      });
    }
  };

  /**
   * GET /api/token-analytics/top-users?limit=10
   * Get users with highest token consumption
   */
  getTopUsers = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      
      logger.info('[Token Analytics] Getting top users by token count', { limit });

      const topUsers = await AITokenTrackingService.getTopUsersByTokenCount(limit);

      res.json({
        success: true,
        data: {
          topUsers,
          limit,
          count: topUsers.length
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get top users', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get top users'
      });
    }
  };

  /**
   * GET /api/token-analytics/features
   * Get token usage statistics by feature
   */
  getFeatureStats = async (req: Request, res: Response): Promise<void> => {
    try {
      logger.info('[Token Analytics] Getting feature statistics');

      const featureStats = await AITokenTrackingService.getTokenUsageByFeature();

      res.json({
        success: true,
        data: {
          features: featureStats,
          totalFeatures: featureStats.length
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get feature stats', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get feature statistics'
      });
    }
  };

  /**
   * GET /api/token-analytics/features/:feature/top-users?limit=10
   * Get top users for a specific feature
   */
  getTopUsersByFeature = async (req: Request, res: Response): Promise<void> => {
    try {
      const feature = param(req.params.feature);
      const limit = parseInt(req.query.limit as string) || 10;
      
      logger.info('[Token Analytics] Getting top users by feature', { feature, limit });

      const topUsers = await AITokenTrackingService.getTopUsersByFeature(feature, limit);

      res.json({
        success: true,
        data: {
          feature,
          topUsers,
          limit,
          count: topUsers.length
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get top users by feature', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get top users by feature'
      });
    }
  };

  /**
   * GET /api/token-analytics/users/:userId
   * Get detailed token usage for a specific user
   */
  getUserStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = param(req.params.userId);
      
      logger.info('[Token Analytics] Getting user statistics', { userId });

      const [totalTokens, usageByFeature, usageHistory] = await Promise.all([
        AITokenTrackingService.getTotalTokensByUser(userId),
        AITokenTrackingService.getTokenUsageByUserAndFeature(userId),
        AITokenTrackingService.getTokenUsageHistory(userId)
      ]);

      res.json({
        success: true,
        data: {
          userId,
          totalTokens,
          usageByFeature,
          recentUsage: usageHistory.slice(0, 20), // Last 20 usage records
          totalUsageRecords: usageHistory.length
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get user stats', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get user statistics'
      });
    }
  };

  /**
   * GET /api/token-analytics/users/:userId/features/:feature
   * Get specific user's usage for a specific feature
   */
  getUserFeatureStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const userId = param(req.params.userId);
      const feature = param(req.params.feature);
      
      logger.info('[Token Analytics] Getting user feature statistics', { userId, feature });

      const [totalTokens, usageHistory] = await Promise.all([
        AITokenTrackingService.getTotalTokensByUserAndFeature(userId, feature),
        AITokenTrackingService.getTokenUsageHistoryByFeature(userId, feature)
      ]);

      res.json({
        success: true,
        data: {
          userId,
          feature,
          totalTokens,
          usageHistory,
          usageCount: usageHistory.length
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get user feature stats', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get user feature statistics'
      });
    }
  };

  /**
   * GET /api/token-analytics/user-feature-matrix
   * Get comprehensive user-feature token usage matrix
   */
  getUserFeatureMatrix = async (req: Request, res: Response): Promise<void> => {
    try {
      logger.info('[Token Analytics] Getting user-feature matrix');

      const matrix = await AITokenTrackingService.getTokenUsageByUserAndFeature();

      // Group by user for easier frontend consumption
      const userMatrix: { [userId: string]: any } = {};
      
      matrix.forEach(item => {
        if (!userMatrix[item.userId]) {
          userMatrix[item.userId] = {
            userId: item.userId,
            userType: item.userType,
            features: {},
            totalTokens: 0,
            totalUsageCount: 0
          };
        }
        
        userMatrix[item.userId].features[item.feature] = {
          totalTokens: item.totalTokens,
          usageCount: item.usageCount
        };
        
        userMatrix[item.userId].totalTokens += item.totalTokens;
        userMatrix[item.userId].totalUsageCount += item.usageCount;
      });

      const users = Object.values(userMatrix).sort((a: any, b: any) => b.totalTokens - a.totalTokens);

      res.json({
        success: true,
        data: {
          users,
          totalUsers: users.length,
          rawMatrix: matrix
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get user-feature matrix', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get user-feature matrix'
      });
    }
  };

  /**
   * GET /api/token-analytics/date-range?startDate=2024-01-01&endDate=2024-01-31
   * Get token usage statistics for a date range
   */
  getDateRangeStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const startDateStr = req.query.startDate as string;
      const endDateStr = req.query.endDate as string;
      
      if (!startDateStr || !endDateStr) {
        res.status(400).json({
          success: false,
          error: 'startDate and endDate query parameters are required (YYYY-MM-DD format)'
        });
        return;
      }

      const startDate = new Date(startDateStr);
      const endDate = new Date(endDateStr);
      
      if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        res.status(400).json({
          success: false,
          error: 'Invalid date format. Use YYYY-MM-DD format'
        });
        return;
      }

      logger.info('[Token Analytics] Getting date range statistics', { startDate, endDate });

      const dateRangeStats = await AITokenTrackingService.getTokenUsageByDateRange(startDate, endDate);

      res.json({
        success: true,
        data: {
          startDate: startDateStr,
          endDate: endDateStr,
          dailyStats: dateRangeStats,
          totalDays: dateRangeStats.length,
          summary: {
            totalTokens: dateRangeStats.reduce((sum, day) => sum + day.totalTokens, 0),
            totalUsages: dateRangeStats.reduce((sum, day) => sum + day.usageCount, 0),
            averageTokensPerDay: dateRangeStats.length > 0 ? 
              Math.round(dateRangeStats.reduce((sum, day) => sum + day.totalTokens, 0) / dateRangeStats.length) : 0
          }
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get date range stats', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get date range statistics'
      });
    }
  };

  /**
   * GET /api/token-analytics/user-types
   * Get statistics by user type (STUDENT vs FACULTY)
   */
  getUserTypeStats = async (req: Request, res: Response): Promise<void> => {
    try {
      logger.info('[Token Analytics] Getting user type statistics');

      const userTypeStats = await AITokenTrackingService.getUserTypeStats();

      res.json({
        success: true,
        data: {
          userTypes: userTypeStats,
          totalUserTypes: userTypeStats.length
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get user type stats', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get user type statistics'
      });
    }
  };

  /**
   * GET /api/token-analytics/leaderboard?limit=20
   * Get comprehensive leaderboard with rankings
   */
  getLeaderboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 20;
      
      logger.info('[Token Analytics] Getting leaderboard', { limit });

      const [topUsers, featureStats] = await Promise.all([
        AITokenTrackingService.getTopUsersByTokenCount(limit),
        AITokenTrackingService.getTokenUsageByFeature()
      ]);

      // Get top users for each feature
      const topUsersByFeature: { [feature: string]: any[] } = {};
      
      for (const featureStat of featureStats) {
        topUsersByFeature[featureStat.feature] = await AITokenTrackingService.getTopUsersByFeature(featureStat.feature, 5);
      }

      res.json({
        success: true,
        data: {
          overallLeaderboard: topUsers.map((user, index) => ({
            rank: index + 1,
            ...user
          })),
          featureLeaderboards: Object.entries(topUsersByFeature).map(([feature, users]) => ({
            feature,
            leaderboard: users.map((user, index) => ({
              rank: index + 1,
              ...user
            }))
          })),
          featureStats
        }
      });
    } catch (error: any) {
      logger.error('[Token Analytics] Failed to get leaderboard', { error: error.message });
      res.status(500).json({
        success: false,
        error: 'Failed to get leaderboard'
      });
    }
  };
}

export default new TokenAnalyticsController();