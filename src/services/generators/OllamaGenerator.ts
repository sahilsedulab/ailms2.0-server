import ollamaService, { OllamaService } from '../OllamaService';
import logger from '../../utils/logger';
import { IAIGenerator, AIResponse, ChatMessage } from '../../types/aiGenerator.types';

/**
 * OllamaGenerator - Wraps OllamaService with specific model configuration
 * This allows orchestration to use specific models while keeping all logic in OllamaService
 */
export class OllamaGenerator implements IAIGenerator {
    private service: OllamaService;
    private model: string;

    constructor(models: string[]) {
        this.service = ollamaService;
        this.model = models.length > 0 ? models[0] : 'qwen2.5:latest';
    }

    getProviderName(): string {
        return 'OLLAMA';
    }

    getCurrentModel(): string {
        return this.model;
    }

    /**
     * Generate content using OllamaService
     */
    async generateContent(prompt: string, maxOutputTokens: number = 512): Promise<AIResponse> {
        logger.info(`[Ollama Generator] Using model: ${this.model}`);
        
        // Use OllamaService which has all the logic
        return await this.service.generate(prompt);
    }

    /**
     * Chat using OllamaService
     */
    async chat(messages: ChatMessage[], maxOutputTokens: number = 256): Promise<AIResponse> {
        logger.info(`[Ollama Generator] Chat using model: ${this.model}`);
        
        // Use OllamaService which has all the logic
        return await this.service.chat(messages);
    }

    /**
     * Stream chat using OllamaService
     */
    async chatStream(messages: ChatMessage[], maxOutputTokens: number = 256, onChunk?: (chunk: string) => void): Promise<{ tokensUsed?: number }> {
        logger.info(`[Ollama Generator] Chat stream using model: ${this.model}`);
        
        // Use OllamaService which has all the logic
        return await this.service.chatStream(messages, onChunk);
    }
}
