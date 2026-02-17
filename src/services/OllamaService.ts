import logger from '../utils/logger';
import { AIResponse, ChatMessage } from '../types/aiGenerator.types';

/**
 * OllamaService - General purpose Ollama AI service
 * 
 * NOTE: This is a stub implementation. Currently only OllamaOcrService is implemented.
 * TODO: Implement full Ollama integration for general AI tasks (generate, chat, chatStream)
 * 
 * For OCR functionality, use OllamaOcrService instead.
 */
export class OllamaService {
  private baseUrl: string;
  private model: string;

  constructor() {
    this.baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    this.model = process.env.OLLAMA_MODEL || 'qwen2.5:latest';
  }

  /**
   * Generate content using Ollama
   * TODO: Implement this method
   */
  async generate(prompt: string): Promise<AIResponse> {
    logger.error('[Ollama Service] General AI generation not implemented yet');
    throw new Error('Ollama general AI generation not implemented. Use Gemini or implement OllamaService.generate()');
  }

  /**
   * Chat using Ollama
   * TODO: Implement this method
   */
  async chat(messages: ChatMessage[]): Promise<AIResponse> {
    logger.error('[Ollama Service] Chat not implemented yet');
    throw new Error('Ollama chat not implemented. Use Gemini or implement OllamaService.chat()');
  }

  /**
   * Stream chat using Ollama
   * TODO: Implement this method
   */
  async chatStream(messages: ChatMessage[], onChunk?: (chunk: string) => void): Promise<{ tokensUsed?: number }> {
    logger.error('[Ollama Service] Chat stream not implemented yet');
    throw new Error('Ollama chat stream not implemented. Use Gemini or implement OllamaService.chatStream()');
  }
}

export default new OllamaService();
