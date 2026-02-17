import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { StudyPlanController } from '../controllers/StudyPlanController';
import { checkRole } from '../middlewares/rbac';

export const createStudyPlanRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new StudyPlanController();

    /**
     * @route   POST /api/study-plans/generate
     * @desc    Generate a new AI study plan (One-Click)
     * @access  Private (Student only)
     */
    router.post(
        '/generate',
        checkRole(keycloak, 'student'),
        controller.generateStudyPlan
    );

    /**
     * @route   GET /api/study-plans/active
     * @desc    Get active study plan for current user
     * @access  Private (Student only)
     */
    router.get(
        '/active',
        checkRole(keycloak, 'student'),
        controller.getActiveStudyPlan
    );

    /**
     * @route   GET /api/study-plans/statistics
     * @desc    Get study plan statistics for current user
     * @access  Private (Student only)
     */
    router.get(
        '/statistics',
        checkRole(keycloak, 'student'),
        controller.getStatistics
    );

    /**
     * @route   GET /api/study-plans
     * @desc    Get all study plans for current user
     * @query   status (optional) - Filter by status: active, completed, archived
     * @access  Private (Student only)
     */
    router.get(
        '/',
        checkRole(keycloak, 'student'),
        controller.getMyStudyPlans
    );

    /**
     * @route   GET /api/study-plans/:id
     * @desc    Get a specific study plan by ID
     * @access  Private (Student only, must own the plan)
     */
    router.get(
        '/:id',
        checkRole(keycloak, 'student'),
        controller.getStudyPlanById
    );

    /**
     * @route   PATCH /api/study-plans/:id/progress
     * @desc    Update progress for a study plan
     * @body    { completedWeeks: number, overallProgress: number }
     * @access  Private (Student only, must own the plan)
     */
    router.patch(
        '/:id/progress',
        checkRole(keycloak, 'student'),
        controller.updateProgress
    );

    /**
     * @route   PATCH /api/study-plans/:id/archive
     * @desc    Archive a study plan (sets status to archived)
     * @access  Private (Student only, must own the plan)
     */
    router.patch(
        '/:id/archive',
        checkRole(keycloak, 'student'),
        controller.archiveStudyPlan
    );

    /**
     * @route   PATCH /api/study-plans/:id/status
     * @desc    Update status of a study plan
     * @body    { status: 'active' | 'completed' | 'archived' }
     * @access  Private (Student only, must own the plan)
     */
    router.patch(
        '/:id/status',
        checkRole(keycloak, 'student'),
        controller.updateStatus
    );

    /**
     * @route   DELETE /api/study-plans/:id
     * @desc    Delete a study plan
     * @access  Private (Student only, must own the plan)
     */
    router.delete(
        '/:id',
        checkRole(keycloak, 'student'),
        controller.deleteStudyPlan
    );

    return router;
};

export default createStudyPlanRoutes;
