    import { Router } from 'express';
    import { uploadChatImage } from '../config/multer.config';
    import { ChatController } from '../controllers/ChatController';
    import { authenticate } from '../middlewares/rbac';
    import * as Keycloak from 'keycloak-connect';

    export function createChatRoutes(keycloak: Keycloak.Keycloak): Router {
        const router = Router();
        const controller = new ChatController();
        
        // All authenticated users can send messages
        router.post('/send', 
            authenticate(keycloak), 
            uploadChatImage, 
            controller.sendMessage.bind(controller)
        );

        // All authenticated users can view chat history (with authorization check in controller)
        router.get('/history/:user1/:user2', 
            authenticate(keycloak), 
            controller.getChatHistory.bind(controller)
        );

        // All authenticated users can view their conversations
        router.get('/conversations/:userId', 
            authenticate(keycloak), 
            controller.getConversations.bind(controller)
        );

        // All authenticated users can mark messages as read
        router.post('/mark-read', 
            authenticate(keycloak), 
            controller.markAsRead.bind(controller)
        );

        return router;
    }
