import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { StudentTimeTrackingController } from '../controllers/StudentTimeTrackingController';
import { authenticate } from '../middlewares/rbac';

export const createTimeTrackRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new StudentTimeTrackingController();

    /**
     * @route POST /api/time-track/save
     * @desc Save time spent on a feature
     */
    router.post('/save', authenticate(keycloak), controller.saveTimeTracking.bind(controller));

    /**
     * @route GET /api/time-track/student/:studentId/:type
     * @desc Get time tracking data for a specific student (for parents)
     * @param studentId - The student's ID
     * @param type - 'all' for all features, 'single' for specific feature, 'summary' for aggregated data
     * @query feature - required for 'single' type
     */
    router.get('/student/:studentId/:type', authenticate(keycloak), controller.getStudentTimeSpent.bind(controller));

    /**
     * @route GET /api/time-track/:type
     * @desc Get time tracking data (daily only)
     * @param type - 'all' for all features, 'single' for specific feature, 'summary' for aggregated data
     * @query feature - required for 'single' type
     */
    router.get('/:type', authenticate(keycloak), controller.getUserTimeSpent.bind(controller));

    return router;
};