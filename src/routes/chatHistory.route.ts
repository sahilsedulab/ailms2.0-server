import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { ChatHistoryController } from '../controllers/ChatHistoryController';
import { checkRole } from '../middlewares/rbac';

/**
 * Factory function to create ChatHistory routes with Student-only access
 * @param keycloak Keycloak instance for authentication and RBAC
 */
export const createChatHistoryRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new ChatHistoryController();

    const STUDENT_ROLE = 'student';

    /**
     * Get all chat histories for current user
     * GET /api/chat-history
     */
    router.get(
        '/',
        checkRole(keycloak, STUDENT_ROLE),
        controller.getAllChats.bind(controller)
    );

    /**
     * Get recent chat histories
     * GET /api/chat-history/recent
     */
    router.get(
        '/recent',
        checkRole(keycloak, STUDENT_ROLE),
        controller.getRecentChats.bind(controller)
    );

    /**
     * Search chat histories
     * GET /api/chat-history/search
     */
    router.get(
        '/search',
        checkRole(keycloak, STUDENT_ROLE),
        controller.searchChats.bind(controller)
    );

    /**
     * Sync local chats with server
     * POST /api/chat-history/sync
     */
    router.post(
        '/sync',
        checkRole(keycloak, STUDENT_ROLE),
        controller.syncChats.bind(controller)
    );

    /**
     * Get a specific chat history
     * GET /api/chat-history/:id
     */
    router.get(
        '/:id',
        checkRole(keycloak, STUDENT_ROLE),
        controller.getChatById.bind(controller)
    );

    /**
     * Create a new chat history
     * POST /api/chat-history
     */
    router.post(
        '/',
        checkRole(keycloak, STUDENT_ROLE),
        controller.createChat.bind(controller)
    );

    /**
     * Update a chat history
     * PUT /api/chat-history/:id
     */
    router.put(
        '/:id',
        checkRole(keycloak, STUDENT_ROLE),
        controller.updateChat.bind(controller)
    );

    /**
     * Update only messages in a chat
     * PATCH /api/chat-history/:id/messages
     */
    router.patch(
        '/:id/messages',
        checkRole(keycloak, STUDENT_ROLE),
        controller.updateMessages.bind(controller)
    );

    /**
     * Archive a chat history
     * PATCH /api/chat-history/:id/archive
     */
    router.patch(
        '/:id/archive',
        checkRole(keycloak, STUDENT_ROLE),
        controller.archiveChat.bind(controller)
    );

    /**
     * Delete a chat history
     * DELETE /api/chat-history/:id
     */
    router.delete(
        '/:id',
        checkRole(keycloak, STUDENT_ROLE),
        controller.deleteChat.bind(controller)
    );

    return router;
};
