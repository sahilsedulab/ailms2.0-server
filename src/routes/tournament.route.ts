import { Router } from 'express';
import * as KeycloakModule from 'keycloak-connect';
import { TournamentController } from '../controllers/TournamentController';
import { checkRole, attachUser } from '../middlewares/rbac';
import { UserRole } from '../types/permissions.type';

type KeycloakInstance = KeycloakModule.Keycloak;

export const createTournamentRoutes = (keycloak: KeycloakInstance): Router => {
    const router = Router();
    const tournamentController = new TournamentController();

    // All tournament actions require the STUDENT role
    const studentOnly = checkRole(keycloak, UserRole.STUDENT);

    /**
     * List all tournaments
     * GET /api/tournament/list
     */
    router.get(
        '/list',
        ...studentOnly,
        attachUser,
        tournamentController.listTournaments
    );

    /**
     * Join a Tournament
     * Only students can register for upcoming weekly tournaments
     */
    router.post(
        '/:id/join',
        ...studentOnly,
        attachUser,
        tournamentController.joinTournament
    );

    /**
     * Move Avatar / Update Location
     * Real-time endpoint for the Treasure Hunt logic
     */
    router.post(
        '/:id/move',
        ...studentOnly,
        attachUser,
        tournamentController.moveAvatar
    );

    /**
     * Solve a clue
     * POST /api/tournament/:id/solve-clue
     */
    router.post(
        '/:id/solve-clue',
        ...studentOnly,
        attachUser,
        tournamentController.solveClue
    );

    /**
     * Live Leaderboard
     * Fetches current rankings for the specific tournament
     */
    router.get(
        '/:id/leaderboard',
        ...studentOnly,
        attachUser,
        tournamentController.getLeaderboard
    );

    router.get(
        '/:id/status',
        ...studentOnly,
        attachUser,
        tournamentController.getStatus
    );

    /**
     * Get proximity radar data
     * GET /api/tournament/:id/proximity
     */
    router.get(
        '/:id/proximity',
        ...studentOnly,
        attachUser,
        tournamentController.getProximity
    );

    return router;
};