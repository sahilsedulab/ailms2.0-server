import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import aiConfigurationController from '../controllers/AiConfigurationController';
import { checkRole } from '../middlewares/rbac';

/**
 * AI Configuration Routes
 * Super Admin only - for managing AI provider settings
 */
export function createAiConfigurationRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();

    /**
     * Get current AI configuration
     * GET /api/admin/ai-config
     * Access: Super Admin only
     */
    router.get(
        '/',
        ...checkRole(keycloak, 'super_admin'),
        aiConfigurationController.getConfiguration.bind(aiConfigurationController)
    );

    /**
     * Update AI configuration
     * POST /api/admin/ai-config
     * Access: Super Admin only
     * 
     * Body:
     * {
     *   "primaryProvider": "OLLAMA" | "GEMINI",
     *   "ollamaModels": ["qwen2.5:latest", "llama3:latest"],
     *   "geminiModels": ["gemini-3-flash-preview", "gemini-2.5-flash"]
     * }
     */
    router.post(
        '/',
        ...checkRole(keycloak, 'super_admin'),
        aiConfigurationController.updateConfiguration.bind(aiConfigurationController)
    );

    /**
     * Test AI configuration
     * POST /api/admin/ai-config/test
     * Access: Super Admin only
     * 
     * Body:
     * {
     *   "prompt": "Say hello"
     * }
     */
    router.post(
        '/test',
        ...checkRole(keycloak, 'super_admin'),
        aiConfigurationController.testConfiguration.bind(aiConfigurationController)
    );

    return router;
}
