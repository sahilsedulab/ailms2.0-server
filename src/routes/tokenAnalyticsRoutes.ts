import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import TokenAnalyticsController from '../controllers/TokenAnalyticsController';
import { authenticate } from '../middlewares/rbac';

export const createTokenAnalyticsRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();

    /**
     * Token Analytics Routes
     * All routes require authentication via Keycloak
     */

    // Overview and general statistics
    /**
     * @route GET /api/token-analytics/overview
     * @desc Get comprehensive overview of token usage statistics
     */
    router.get('/overview', authenticate(keycloak), TokenAnalyticsController.getOverview);

    /**
     * @route GET /api/token-analytics/leaderboard
     * @desc Get comprehensive leaderboard with rankings
     * @query limit - Number of top users to return (default: 20)
     */
    router.get('/leaderboard', authenticate(keycloak), TokenAnalyticsController.getLeaderboard);

    // User-based analytics
    /**
     * @route GET /api/token-analytics/top-users
     * @desc Get users with highest token consumption
     * @query limit - Number of top users to return (default: 10)
     */
    router.get('/top-users', authenticate(keycloak), TokenAnalyticsController.getTopUsers);

    /**
     * @route GET /api/token-analytics/users/:userId
     * @desc Get detailed token usage for a specific user
     * @param userId - User ID to get statistics for
     */
    router.get('/users/:userId', authenticate(keycloak), TokenAnalyticsController.getUserStats);

    /**
     * @route GET /api/token-analytics/users/:userId/features/:feature
     * @desc Get specific user's usage for a specific feature
     * @param userId - User ID
     * @param feature - AI feature name
     */
    router.get('/users/:userId/features/:feature', authenticate(keycloak), TokenAnalyticsController.getUserFeatureStats);

    /**
     * @route GET /api/token-analytics/user-feature-matrix
     * @desc Get comprehensive user-feature token usage matrix
     */
    router.get('/user-feature-matrix', authenticate(keycloak), TokenAnalyticsController.getUserFeatureMatrix);

    // Feature-based analytics
    /**
     * @route GET /api/token-analytics/features
     * @desc Get token usage statistics by feature
     */
    router.get('/features', authenticate(keycloak), TokenAnalyticsController.getFeatureStats);

    /**
     * @route GET /api/token-analytics/features/:feature/top-users
     * @desc Get top users for a specific feature
     * @param feature - AI feature name
     * @query limit - Number of top users to return (default: 10)
     */
    router.get('/features/:feature/top-users', authenticate(keycloak), TokenAnalyticsController.getTopUsersByFeature);

    // User type analytics
    /**
     * @route GET /api/token-analytics/user-types
     * @desc Get statistics by user type (STUDENT vs FACULTY)
     */
    router.get('/user-types', authenticate(keycloak), TokenAnalyticsController.getUserTypeStats);

    // Date range analytics
    /**
     * @route GET /api/token-analytics/date-range
     * @desc Get token usage statistics for a date range
     * @query startDate - Start date in YYYY-MM-DD format (required)
     * @query endDate - End date in YYYY-MM-DD format (required)
     */
    router.get('/date-range', authenticate(keycloak), TokenAnalyticsController.getDateRangeStats);

    return router;
};