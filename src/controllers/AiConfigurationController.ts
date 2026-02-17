import { Request, Response } from 'express';
import aiOrchestrationService from '../services/AIOrchestrationService';
import geminiService from '../services/GeminiService';
import { AIProvider } from '../entities/AiConfiguration';
import logger from '../utils/logger';

export class AiConfigurationController {
    /**
     * Get current AI configuration
     * GET /api/admin/ai-config
     */
    async getConfiguration(req: Request, res: Response) {
        try {
            const config = await aiOrchestrationService.getCurrentConfiguration();
            
            res.json({
                success: true,
                data: {
                    primaryProvider: config.primaryProvider,
                    ollamaModels: config.ollamaModels,
                    geminiModels: config.geminiModels,
                    updatedAt: config.updatedAt
                }
            });
        } catch (error: any) {
            logger.error('[AI Config] Failed to get configuration', { error: error.message });
            res.status(500).json({
                success: false,
                error: 'Failed to retrieve AI configuration'
            });
        }
    }

    /**
     * Update AI configuration (Super Admin only)
     * POST /api/admin/ai-config
     * 
     * Body:
     * {
     *   "primaryProvider": "OLLAMA" | "GEMINI",
     *   "ollamaModels": ["qwen2.5:latest", "llama3:latest"],
     *   "geminiModels": ["gemini-3-flash-preview", "gemini-2.5-flash"]
     * }
     */
    async updateConfiguration(req: Request, res: Response) {
        try {
            const { primaryProvider, ollamaModels, geminiModels } = req.body;

            // Validation
            if (!primaryProvider || !Object.values(AIProvider).includes(primaryProvider)) {
                return res.status(400).json({
                    success: false,
                    error: 'Invalid primaryProvider. Must be "OLLAMA" or "GEMINI"'
                });
            }

            if (ollamaModels && (!Array.isArray(ollamaModels) || ollamaModels.length === 0)) {
                return res.status(400).json({
                    success: false,
                    error: 'ollamaModels must be a non-empty array of strings'
                });
            }

            if (geminiModels && (!Array.isArray(geminiModels) || geminiModels.length === 0)) {
                return res.status(400).json({
                    success: false,
                    error: 'geminiModels must be a non-empty array of strings'
                });
            }

            const config = await aiOrchestrationService.updateConfiguration(
                primaryProvider,
                ollamaModels,
                geminiModels
            );

            // Clear Gemini model cache to force refresh from database
            geminiService.clearModelCache();

            logger.info('[AI Config] Configuration updated by admin', {
                primaryProvider: config.primaryProvider,
                ollamaModelsCount: config.ollamaModels.length,
                geminiModelsCount: config.geminiModels.length
            });

            res.json({
                success: true,
                message: 'AI configuration updated successfully',
                data: {
                    primaryProvider: config.primaryProvider,
                    ollamaModels: config.ollamaModels,
                    geminiModels: config.geminiModels,
                    updatedAt: config.updatedAt
                }
            });
        } catch (error: any) {
            logger.error('[AI Config] Failed to update configuration', { error: error.message });
            res.status(500).json({
                success: false,
                error: 'Failed to update AI configuration'
            });
        }
    }

    /**
     * Test AI configuration with a simple prompt
     * POST /api/admin/ai-config/test
     * 
     * Body:
     * {
     *   "prompt": "Say hello"
     * }
     */
    async testConfiguration(req: Request, res: Response) {
        try {
            const { prompt } = req.body;

            if (!prompt || typeof prompt !== 'string') {
                return res.status(400).json({
                    success: false,
                    error: 'Prompt is required and must be a string'
                });
            }

            const startTime = Date.now();
            const result = await aiOrchestrationService.getAIResponse(prompt, 100);
            const duration = Date.now() - startTime;

            res.json({
                success: true,
                message: 'AI test completed successfully',
                data: {
                    response: result.content,
                    tokensUsed: result.tokensUsed,
                    durationMs: duration
                }
            });
        } catch (error: any) {
            logger.error('[AI Config] Test failed', { error: error.message });
            
            // Check if it's an AIServiceUnavailableError
            if (error.name === 'AIServiceUnavailableError') {
                return res.status(503).json({
                    success: false,
                    error: error.message,
                    attempts: error.attempts
                });
            }

            res.status(500).json({
                success: false,
                error: 'AI test failed: ' + error.message
            });
        }
    }
}

export default new AiConfigurationController();
