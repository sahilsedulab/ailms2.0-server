/**
 * Standard interface for all AI content generators
 * Implements Strategy Pattern for easy provider switching
 */
export interface IAIGenerator {
    /**
     * Generate content from a text prompt
     * @param prompt - The input prompt
     * @param maxOutputTokens - Maximum tokens in response
     * @returns Generated content and token usage
     */
    generateContent(prompt: string, maxOutputTokens?: number): Promise<AIResponse>;

    /**
     * Chat with the AI using message history
     * @param messages - Array of chat messages
     * @param maxOutputTokens - Maximum tokens in response
     * @returns Generated response and token usage
     */
    chat(messages: ChatMessage[], maxOutputTokens?: number): Promise<AIResponse>;

    /**
     * Stream chat with the AI using message history
     * @param messages - Array of chat messages
     * @param maxOutputTokens - Maximum tokens in response
     * @param onChunk - Callback function for each streamed chunk
     * @returns Token usage
     */
    chatStream?(messages: ChatMessage[], maxOutputTokens?: number, onChunk?: (chunk: string) => void): Promise<{ tokensUsed?: number }>;

    /**
     * Get the name of the current model being used
     */
    getCurrentModel(): string;

    /**
     * Get the provider name
     */
    getProviderName(): string;
}

/**
 * Standard AI response structure
 */
export interface AIResponse {
    content: string;
    tokensUsed?: number;
}

/**
 * Chat message structure
 */
export interface ChatMessage {
    role: 'system' | 'user' | 'assistant' | 'model';
    content: string;
}

/**
 * File upload response structure
 */
export interface FileUploadResponse {
    uri: string;
    name: string;
    mimeType: string;
}

/**
 * AI provider types
 */
export type AIProviderType = 'GEMINI' | 'OLLAMA';

/**
 * Error thrown when all AI models fail
 */
export class AIServiceUnavailableError extends Error {
    public readonly attempts: Array<{
        provider: string;
        model: string;
        error: string;
    }>;

    constructor(message: string, attempts: Array<{ provider: string; model: string; error: string }>) {
        super(message);
        this.name = 'AIServiceUnavailableError';
        this.attempts = attempts;
    }
}

/**
 * AI Configuration from database
 */
export interface AIConfigurationData {
    id: number;
    primaryProvider: AIProviderType;
    ollamaModels: string[];
    geminiModels: string[];
    createdAt: Date;
    updatedAt: Date;
}
