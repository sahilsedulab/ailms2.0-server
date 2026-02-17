import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { TopicPlanController } from '../controllers/TopicPlanController';
import { checkRole } from '../middlewares/rbac';

/**
 * TopicPlan Routes - Pure AI Chatbot
 * Simplified to only handle chat commands
 * @param keycloak Keycloak instance for authentication and RBAC
 */
export const createTopicPlanRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new TopicPlanController();

    // Define the required role for all TopicPlan features
    const STUDENT_ROLE = 'student';

    /**
     * Pure AI Chatbot - Execute chat commands
     * POST /api/topic-plans/command
     * Answers any question with personalized student context
     */
    router.post(
        '/command',
        checkRole(keycloak, STUDENT_ROLE),
        controller.executeChatCommand.bind(controller)
    );

    return router;
};