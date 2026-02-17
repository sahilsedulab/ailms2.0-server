import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { ActivityController } from '../controllers/ActivityController';
import { authenticate } from '../middlewares/rbac';

export const createActivityRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new ActivityController();

    // Get activities for authenticated user
    router.get('/', authenticate(keycloak), controller.getActivities.bind(controller));

    // Get unread count
    router.get('/unread-count', authenticate(keycloak), controller.getUnreadCount.bind(controller));

    // Mark all activities as read
    router.patch('/read-all', authenticate(keycloak), controller.markAllAsRead.bind(controller));

    // Mark specific activity as read
    router.patch('/:activityId/read', authenticate(keycloak), controller.markAsRead.bind(controller));

    // Delete specific activity
    router.delete('/:activityId', authenticate(keycloak), controller.deleteActivity.bind(controller));

    return router;
};
