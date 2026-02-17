import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { ChallengeController } from '../controllers/ChallengeController';
import { authenticate } from '../middlewares/rbac';

export const createChallengeRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new ChallengeController();

    /**
     * Create a new challenge
     * POST /api/challenges/create
     * Body: { opponentId, subject, topic }
     */
    router.post('/create', authenticate(keycloak), controller.createChallenge.bind(controller));

    /**
     * Submit an attempt (score)
     * POST /api/challenges/submit
     * Body: { challengeId, score, timeTaken }
     */
    router.post('/submit', authenticate(keycloak), controller.submitAttempt.bind(controller));

    /**
     * Get user statistics (Wins, Win Rate, etc.)
     * GET /api/challenges/stats/me
     * NOTE: This must be defined BEFORE /:id to avoid "stats" being interpreted as an ID
     */
    router.get('/stats/me', authenticate(keycloak), controller.getMyStats.bind(controller));

    /**
     * Get pending challenges where I am the opponent
     * GET /api/challenges/pending
     */
    router.get('/pending', authenticate(keycloak), controller.getPendingChallenges.bind(controller));

    /**
     * Accept a challenge
     * POST /api/challenges/:id/accept
     */
    router.post('/:id/accept', authenticate(keycloak), controller.acceptChallenge.bind(controller));

    /**
     * Reject a challenge
     * POST /api/challenges/:id/reject
     */
    router.post('/:id/reject', authenticate(keycloak), controller.rejectChallenge.bind(controller));

    /**
     * Get a specific challenge (Fetch questions to play)
     * GET /api/challenges/:id
     */
    router.get('/:id', authenticate(keycloak), controller.getChallenge.bind(controller));

    /**
     * Get history between logged-in user and a specific profile
     * GET /api/challenges/history/:targetProfileId
     */
    router.get('/history/:targetProfileId', authenticate(keycloak), controller.getHeadToHeadHistory.bind(controller));

    return router;
};