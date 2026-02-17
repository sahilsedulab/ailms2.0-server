import AppDataSource from '../ormconfig';
import { AiConfiguration, AIProvider } from '../entities/AiConfiguration';
import { IAIGenerator, AIServiceUnavailableError, ChatMessage } from '../types/aiGenerator.types';
import { GeminiGenerator } from './generators/GeminiGenerator';
// import { OllamaGenerator } from './generators/OllamaGenerator'; // TODO: Implement general OllamaService for AI generation
import logger from '../utils/logger';

/**
 * AI Orchestration Service
 * Implements Chain of Responsibility pattern for multi-model fallback
 * 
 * Key Design Decisions:
 * - Generators delegate to existing services (no code duplication)
 * - File operations use GeminiService directly (Gemini-specific feature)
 * - Text generation uses orchestration with automatic fallback
 */
export class AIOrchestrationService {
    private configRepository = AppDataSource.getRepository(AiConfiguration);

    /**
     * Get the current AI configuration from database
     * Creates default config if none exists
     */
    private async getConfiguration(): Promise<AiConfiguration> {
        let config = await this.configRepository.findOne({ where: { id: 1 } });
        
        if (!config) {
            // Create default configuration
            config = this.configRepository.create({
                primaryProvider: AIProvider.GEMINI,
                ollamaModels: ['qwen2.5:latest', 'llama3:latest'],
                geminiModels: ['gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.5-flash-lite']
            });
            await this.configRepository.save(config);
            logger.info('[AI Orchestration] Created default AI configuration');
        }

        return config;
    }

    /**
     * Create a generator instance for a specific provider
     */
    private createGenerator(provider: AIProvider, models: string[]): IAIGenerator {
        if (provider === AIProvider.GEMINI) {
            return new GeminiGenerator(models);
        } else if (provider === AIProvider.OLLAMA) {
            // TODO: Implement general OllamaService for AI generation (not OCR)
            // For now, fallback to Gemini
            logger.warn('[AI Orchestration] Ollama general AI not implemented yet, using Gemini');
            return new GeminiGenerator(models);
        }
        throw new Error(`Unknown provider: ${provider}`);
    }

    /**
     * Try to generate content with a specific generator
     * Returns null if generation fails
     */
    private async tryGenerate(
        generator: IAIGenerator,
        prompt: string,
        maxOutputTokens: number
    ): Promise<{ content: string; tokensUsed?: number } | null> {
        try {
            const result = await generator.generateContent(prompt, maxOutputTokens);
            logger.info(`[AI Orchestration] Success with ${generator.getProviderName()}/${generator.getCurrentModel()}`);
            return result;
        } catch (error: any) {
            logger.warn(`[AI Orchestration] Failed with ${generator.getProviderName()}/${generator.getCurrentModel()}`, {
                error: error.message
            });
            return null;
        }
    }

    /**
     * Try to chat with a specific generator
     * Returns null if chat fails
     */
    private async tryChat(
        generator: IAIGenerator,
        messages: ChatMessage[],
        maxOutputTokens: number
    ): Promise<{ content: string; tokensUsed?: number } | null> {
        try {
            const result = await generator.chat(messages, maxOutputTokens);
            logger.info(`[AI Orchestration] Chat success with ${generator.getProviderName()}/${generator.getCurrentModel()}`);
            return result;
        } catch (error: any) {
            logger.warn(`[AI Orchestration] Chat failed with ${generator.getProviderName()}/${generator.getCurrentModel()}`, {
                error: error.message
            });
            return null;
        }
    }

    /**
     * Main method: Get AI response with automatic fallback
     * 
     * @param prompt - The input prompt
     * @param maxOutputTokens - Maximum tokens in response
     * @returns Generated content and token usage
     * @throws AIServiceUnavailableError if all models fail
     */
    async getAIResponse(prompt: string, maxOutputTokens: number = 512): Promise<{ content: string; tokensUsed?: number }> {
        const config = await this.getConfiguration();
        
        const primaryProvider = config.primaryProvider;
        const secondaryProvider = primaryProvider === AIProvider.GEMINI ? AIProvider.OLLAMA : AIProvider.GEMINI;
        
        const primaryModels = primaryProvider === AIProvider.GEMINI ? config.geminiModels : config.ollamaModels;
        const secondaryModels = secondaryProvider === AIProvider.GEMINI ? config.geminiModels : config.ollamaModels;

        logger.info('[AI Orchestration] Starting AI response generation', {
            primaryProvider,
            secondaryProvider,
            primaryModels: primaryModels.length,
            secondaryModels: secondaryModels.length
        });

        const attempts: Array<{ provider: string; model: string; error: string }> = [];

        // Phase 1: Try Primary Provider with all its models
        logger.info(`[AI Orchestration] Phase 1: Trying ${primaryProvider} with ${primaryModels.length} models`);
        for (const model of primaryModels) {
            try {
                const generator = this.createGenerator(primaryProvider, [model]);
                const result = await this.tryGenerate(generator, prompt, maxOutputTokens);
                
                if (result) {
                    logger.info(`[AI Orchestration] ✓ Success with ${primaryProvider}/${model}`);
                    return result;
                }
                
                attempts.push({
                    provider: primaryProvider,
                    model,
                    error: 'Generation returned null'
                });
            } catch (error: any) {
                logger.warn(`[AI Orchestration] ✗ ${primaryProvider}/${model} failed, switching to next...`, {
                    error: error.message
                });
                attempts.push({
                    provider: primaryProvider,
                    model,
                    error: error.message
                });
            }
        }

        // Phase 2: Cross-Provider Fallback - Try Secondary Provider
        logger.info(`[AI Orchestration] Phase 2: Primary provider exhausted, trying ${secondaryProvider} with ${secondaryModels.length} models`);
        for (const model of secondaryModels) {
            try {
                const generator = this.createGenerator(secondaryProvider, [model]);
                const result = await this.tryGenerate(generator, prompt, maxOutputTokens);
                
                if (result) {
                    logger.info(`[AI Orchestration] ✓ Success with ${secondaryProvider}/${model} (fallback)`);
                    return result;
                }
                
                attempts.push({
                    provider: secondaryProvider,
                    model,
                    error: 'Generation returned null'
                });
            } catch (error: any) {
                logger.warn(`[AI Orchestration] ✗ ${secondaryProvider}/${model} failed, switching to next...`, {
                    error: error.message
                });
                attempts.push({
                    provider: secondaryProvider,
                    model,
                    error: error.message
                });
            }
        }

        // Phase 3: All models failed
        logger.error('[AI Orchestration] All AI models failed', { attempts });
        throw new AIServiceUnavailableError(
            'All AI services are currently unavailable. Please try again later.',
            attempts
        );
    }

    /**
     * Chat with AI with automatic fallback
     * 
     * @param messages - Array of chat messages
     * @param maxOutputTokens - Maximum tokens in response
     * @returns Generated response and token usage
     * @throws AIServiceUnavailableError if all models fail
     */
    async chat(messages: ChatMessage[], maxOutputTokens: number = 256): Promise<{ content: string; tokensUsed?: number }> {
        const config = await this.getConfiguration();
        
        const primaryProvider = config.primaryProvider;
        const secondaryProvider = primaryProvider === AIProvider.GEMINI ? AIProvider.OLLAMA : AIProvider.GEMINI;
        
        const primaryModels = primaryProvider === AIProvider.GEMINI ? config.geminiModels : config.ollamaModels;
        const secondaryModels = secondaryProvider === AIProvider.GEMINI ? config.geminiModels : config.ollamaModels;

        logger.info('[AI Orchestration] Starting AI chat', {
            primaryProvider,
            secondaryProvider,
            messageCount: messages.length
        });

        const attempts: Array<{ provider: string; model: string; error: string }> = [];

        // Phase 1: Try Primary Provider
        logger.info(`[AI Orchestration] Phase 1: Trying ${primaryProvider} for chat`);
        for (const model of primaryModels) {
            try {
                const generator = this.createGenerator(primaryProvider, [model]);
                const result = await this.tryChat(generator, messages, maxOutputTokens);
                
                if (result) {
                    logger.info(`[AI Orchestration] ✓ Chat success with ${primaryProvider}/${model}`);
                    return result;
                }
                
                attempts.push({
                    provider: primaryProvider,
                    model,
                    error: 'Chat returned null'
                });
            } catch (error: any) {
                logger.warn(`[AI Orchestration] ✗ ${primaryProvider}/${model} chat failed, switching to next...`, {
                    error: error.message
                });
                attempts.push({
                    provider: primaryProvider,
                    model,
                    error: error.message
                });
            }
        }

        // Phase 2: Try Secondary Provider
        logger.info(`[AI Orchestration] Phase 2: Trying ${secondaryProvider} for chat (fallback)`);
        for (const model of secondaryModels) {
            try {
                const generator = this.createGenerator(secondaryProvider, [model]);
                const result = await this.tryChat(generator, messages, maxOutputTokens);
                
                if (result) {
                    logger.info(`[AI Orchestration] ✓ Chat success with ${secondaryProvider}/${model} (fallback)`);
                    return result;
                }
                
                attempts.push({
                    provider: secondaryProvider,
                    model,
                    error: 'Chat returned null'
                });
            } catch (error: any) {
                logger.warn(`[AI Orchestration] ✗ ${secondaryProvider}/${model} chat failed, switching to next...`, {
                    error: error.message
                });
                attempts.push({
                    provider: secondaryProvider,
                    model,
                    error: error.message
                });
            }
        }

        // Phase 3: All models failed
        logger.error('[AI Orchestration] All AI chat models failed', { attempts });
        throw new AIServiceUnavailableError(
            'All AI chat services are currently unavailable. Please try again later.',
            attempts
        );
    }

    /**
     * Stream chat with AI with automatic fallback
     * 
     * @param messages - Array of chat messages
     * @param maxOutputTokens - Maximum tokens in response
     * @param onChunk - Callback function for each streamed chunk
     * @returns Token usage
     * @throws AIServiceUnavailableError if all models fail
     */
    async chatStream(
        messages: ChatMessage[],
        maxOutputTokens: number = 256,
        onChunk: (chunk: string) => void
    ): Promise<{ tokensUsed?: number }> {
        const config = await this.getConfiguration();
        
        const primaryProvider = config.primaryProvider;
        const secondaryProvider = primaryProvider === AIProvider.GEMINI ? AIProvider.OLLAMA : AIProvider.GEMINI;
        
        const primaryModels = primaryProvider === AIProvider.GEMINI ? config.geminiModels : config.ollamaModels;
        const secondaryModels = secondaryProvider === AIProvider.GEMINI ? config.geminiModels : config.ollamaModels;

        logger.info('[AI Orchestration] Starting AI chat stream', {
            primaryProvider,
            secondaryProvider,
            messageCount: messages.length
        });

        const attempts: Array<{ provider: string; model: string; error: string }> = [];

        // Phase 1: Try Primary Provider
        logger.info(`[AI Orchestration] Phase 1: Trying ${primaryProvider} for chat stream`);
        for (const model of primaryModels) {
            try {
                const generator = this.createGenerator(primaryProvider, [model]);
                
                if (generator.chatStream) {
                    const result = await generator.chatStream(messages, maxOutputTokens, onChunk);
                    logger.info(`[AI Orchestration] ✓ Chat stream success with ${primaryProvider}/${model}`);
                    return result;
                }
            } catch (error: any) {
                logger.warn(`[AI Orchestration] ✗ ${primaryProvider}/${model} chat stream failed, switching to next...`, {
                    error: error.message
                });
                attempts.push({
                    provider: primaryProvider,
                    model,
                    error: error.message
                });
            }
        }

        // Phase 2: Try Secondary Provider
        logger.info(`[AI Orchestration] Phase 2: Trying ${secondaryProvider} for chat stream (fallback)`);
        for (const model of secondaryModels) {
            try {
                const generator = this.createGenerator(secondaryProvider, [model]);
                
                if (generator.chatStream) {
                    const result = await generator.chatStream(messages, maxOutputTokens, onChunk);
                    logger.info(`[AI Orchestration] ✓ Chat stream success with ${secondaryProvider}/${model} (fallback)`);
                    return result;
                }
            } catch (error: any) {
                logger.warn(`[AI Orchestration] ✗ ${secondaryProvider}/${model} chat stream failed, switching to next...`, {
                    error: error.message
                });
                attempts.push({
                    provider: secondaryProvider,
                    model,
                    error: error.message
                });
            }
        }

        // Phase 3: All models failed
        logger.error('[AI Orchestration] All AI chat stream models failed', { attempts });
        throw new AIServiceUnavailableError(
            'All AI chat services are currently unavailable. Please try again later.',
            attempts
        );
    }

    /**
     * Upload a file to Gemini File API
     * Note: This always uses Gemini (Gemini-specific feature)
     */
    async uploadFile(
        filePath: string,
        mimeType: string,
        displayName?: string
    ): Promise<{ uri: string; name: string; mimeType: string }> {
        logger.info('[AI Orchestration] Using Gemini for file upload');
        
        // Get Gemini configuration
        const config = await this.getConfiguration();
        const geminiGenerator = new GeminiGenerator(config.geminiModels);
        
        return await geminiGenerator.uploadFile(filePath, mimeType, displayName);
    }

    /**
     * Process a document using Gemini File API
     * Note: This always uses Gemini (Gemini-specific feature)
     */
    async processDocumentWithFileSearch(
        fileUri: string,
        fileMimeType: string,
        prompt: string,
        maxOutputTokens: number = 2048
    ): Promise<{ content: string; tokensUsed?: number }> {
        logger.info('[AI Orchestration] Using Gemini for document processing');
        
        // Get Gemini configuration
        const config = await this.getConfiguration();
        const geminiGenerator = new GeminiGenerator(config.geminiModels);
        
        return await geminiGenerator.processDocumentWithFileSearch(fileUri, fileMimeType, prompt, maxOutputTokens);
    }

    /**
     * Delete a file from Gemini File API
     * Note: This always uses Gemini (Gemini-specific feature)
     */
    async deleteFile(fileName: string): Promise<void> {
        logger.info('[AI Orchestration] Using Gemini for file deletion');
        
        // Get Gemini configuration
        const config = await this.getConfiguration();
        const geminiGenerator = new GeminiGenerator(config.geminiModels);
        
        return await geminiGenerator.deleteFile(fileName);
    }

    /**
     * Upload PDF for AI question generation
     * Note: This always uses Gemini (Gemini-specific feature)
     */
    async uploadPdfForAiQuestionGeneration(filePath: string): Promise<{ uri: string; name: string; mimeType: string }> {
        logger.info('[AI Orchestration] Using Gemini for PDF upload (question generation)');
        
        // Get Gemini configuration
        const config = await this.getConfiguration();
        const geminiGenerator = new GeminiGenerator(config.geminiModels);
        
        return await geminiGenerator.uploadPdfForAiQuestionGeneration(filePath);
    }

    /**
     * Get current configuration
     */
    async getCurrentConfiguration(): Promise<AiConfiguration> {
        return this.getConfiguration();
    }

    /**
     * Update AI configuration (Super Admin only)
     */
    async updateConfiguration(
        primaryProvider: AIProvider,
        ollamaModels?: string[],
        geminiModels?: string[]
    ): Promise<AiConfiguration> {
        let config = await this.getConfiguration();

        config.primaryProvider = primaryProvider;
        
        if (ollamaModels && ollamaModels.length > 0) {
            config.ollamaModels = ollamaModels;
        }
        
        if (geminiModels && geminiModels.length > 0) {
            config.geminiModels = geminiModels;
        }

        await this.configRepository.save(config);
        
        logger.info('[AI Orchestration] Configuration updated', {
            primaryProvider: config.primaryProvider,
            ollamaModels: config.ollamaModels,
            geminiModels: config.geminiModels
        });

        return config;
    }
}

export default new AIOrchestrationService();
