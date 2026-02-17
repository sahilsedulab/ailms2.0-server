import { Router } from 'express';
import * as KeycloakModule from 'keycloak-connect';
import odysseyController from '../controllers/OdysseyController';
import { checkRole, attachUser } from '../middlewares/rbac';
import { UserRole } from '../types/permissions.type';

type KeycloakInstance = KeycloakModule.Keycloak;

/**
 * Subject Odyssey Routes
 * Handles the narrative RPG journey and procedural world generation
 */
export const createOdysseyRoutes = (keycloak: KeycloakInstance): Router => {
    const router = Router();

    // All Odyssey features are strictly for students
    const studentOnly = checkRole(keycloak, UserRole.STUDENT);

    /**
     * @route   POST /api/odyssey/init
     * @desc    Start a new journey or resume an existing one for a subject
     * @access  Student
     */
    router.post(
        '/init',
        ...studentOnly,
        attachUser,
        odysseyController.initJourney
    );

    /**
     * @route   POST /api/odyssey/boss
     * @desc    Generate or fetch boss data when a chapter exploration is complete
     * @access  Student
     */
    router.post(
        '/boss',
        ...studentOnly,
        attachUser,
        odysseyController.generateBossForChapter
    );

    /**
     * @route   POST /api/odyssey/boss-quest
     * @desc    Generate boss battle quest (harder questions for final challenge)
     * @access  Student
     */
    router.post(
        '/boss-quest',
        ...studentOnly,
        attachUser,
        odysseyController.generateBossQuest
    );

    /**
     * @route   GET /api/odyssey/progress/:studentProfileId
     * @desc    Get all active subject journeys for a specific student
     * @access  Student
     */
    router.get(
        '/progress/:studentProfileId',
        ...studentOnly,
        attachUser,
        odysseyController.getAllMyProgress
    );

    /**
     * @route   POST /api/odyssey/quest
     * @desc    Generate a chapter quest (lesson + quiz)
     * @access  Student
     */
    router.post(
        '/quest',
        ...studentOnly,
        attachUser,
        odysseyController.generateChapterQuest
    );

    /**
     * @route   POST /api/odyssey/complete-chapter
     * @desc    Complete a chapter and update progress
     * @access  Student
     */
    router.post(
        '/complete-chapter',
        ...studentOnly,
        attachUser,
        odysseyController.completeChapter
    );

    /**
     * @route   POST /api/odyssey/complete-boss
     * @desc    Complete the boss battle and finish the world
     * @access  Student
     */
    router.post(
        '/complete-boss',
        ...studentOnly,
        attachUser,
        odysseyController.completeBossBattle
    );

    return router;
};