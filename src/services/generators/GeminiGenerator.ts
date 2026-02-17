import geminiService, { GeminiService } from '../GeminiService';
import logger from '../../utils/logger';
import { IAIGenerator, AIResponse, ChatMessage, FileUploadResponse } from '../../types/aiGenerator.types';

/**
 * GeminiGenerator - Wraps GeminiService with specific model configuration
 * This allows orchestration to use specific models while keeping all logic in GeminiService
 */
export class GeminiGenerator implements IAIGenerator {
    private service: GeminiService;
    private model: string;

    constructor(models: string[]) {
        this.service = geminiService;
        this.model = models.length > 0 ? models[0] : 'gemini-3-flash-preview';
    }

    getProviderName(): string {
        return 'GEMINI';
    }

    getCurrentModel(): string {
        return this.model;
    }

    /**
     * Generate content using GeminiService
     * Note: GeminiService handles model rotation internally, but we specify the starting model
     */
    async generateContent(prompt: string, maxOutputTokens: number = 512): Promise<AIResponse> {
        logger.info(`[Gemini Generator] Using model: ${this.model}`);
        
        // Use GeminiService which has all the logic including retries and model rotation
        return await this.service.generate(prompt, 3, maxOutputTokens);
    }

    /**
     * Chat using GeminiService
     */
    async chat(messages: ChatMessage[], maxOutputTokens: number = 256): Promise<AIResponse> {
        logger.info(`[Gemini Generator] Chat using model: ${this.model}`);
        
        // Use GeminiService which has all the logic
        return await this.service.chat(messages, maxOutputTokens);
    }

  /**
   * Stream chat using GeminiService
   */
  async chatStream(messages: ChatMessage[], maxOutputTokens: number = 256, onChunk?: (chunk: string) => void): Promise<{ tokensUsed?: number }> {
    logger.info(`[Gemini Generator] Chat stream using model: ${this.model}`);
    
    // Use GeminiService which has all the logic
    return await this.service.chatStream(messages, maxOutputTokens, onChunk);
  }

    /**
     * Upload file - delegates to GeminiService
     */
    async uploadFile(filePath: string, mimeType: string, displayName?: string): Promise<FileUploadResponse> {
        return await this.service.uploadFile(filePath, mimeType, displayName);
    }

    /**
     * Process document with file search - delegates to GeminiService
     */
    async processDocumentWithFileSearch(
        fileUri: string,
        fileMimeType: string,
        prompt: string,
        maxOutputTokens: number = 2048
    ): Promise<AIResponse> {
        return await this.service.processDocumentWithFileSearch(fileUri, fileMimeType, prompt, maxOutputTokens);
    }

    /**
     * Delete file - delegates to GeminiService
     */
    async deleteFile(fileName: string): Promise<void> {
        return await this.service.deleteFile(fileName);
    }

    /**
     * Upload PDF for AI question generation - delegates to GeminiService
     */
    async uploadPdfForAiQuestionGeneration(filePath: string): Promise<FileUploadResponse> {
        return await this.service.uploadPdfForAiQuestionGeneration(filePath);
    }
}
