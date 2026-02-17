import axios from "axios";
import logger from "../utils/logger";
import { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } from "@google/generative-ai";
import * as fs from "fs";
import AppDataSource from "../ormconfig";
import { AiConfiguration } from "../entities/AiConfiguration";

export class GeminiService {
  private genAI: GoogleGenerativeAI;
  private currentModelIndex: number = 0;
  private modelFailureCount: Map<string, number> = new Map();
  private lastModelRotation: number = Date.now();
  private configRepository = AppDataSource.getRepository(AiConfiguration);
  private cachedModels: string[] | null = null;
  private lastModelFetch: number = 0;
  private MODEL_CACHE_TTL = 60000; // Cache models for 1 minute

  constructor() {
    const apiKey = this.getApiKey();
    this.genAI = new GoogleGenerativeAI(apiKey);
  }

  private getApiKey(): string {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY environment variable is not set");
    }
    return key;
  }

  /**
   * Get available Gemini models from database configuration
   * Uses caching to avoid frequent database queries
   */
  private async getAvailableModels(): Promise<string[]> {
    const now = Date.now();
    
    // Return cached models if still valid
    if (this.cachedModels && (now - this.lastModelFetch) < this.MODEL_CACHE_TTL) {
      return this.cachedModels;
    }

    try {
      // Fetch from database
      let config = await this.configRepository.findOne({ where: { id: 1 } });
      
      if (!config || !config.geminiModels || config.geminiModels.length === 0) {
        // Fallback to default models if no config exists
        logger.warn('[Gemini] No models configured in database, using defaults');
        this.cachedModels = [
          'gemini-3-flash-preview',
          'gemini-2.5-flash',
          'gemini-2.5-pro',
          'gemini-2.5-flash-lite'
        ];
      } else {
        this.cachedModels = config.geminiModels;
        logger.info(`[Gemini] Loaded ${this.cachedModels.length} models from database`);
      }
      
      this.lastModelFetch = now;
      return this.cachedModels;
    } catch (error: any) {
      logger.error('[Gemini] Failed to fetch models from database', { error: error.message });
      
      // Fallback to default models on error
      if (!this.cachedModels) {
        this.cachedModels = [
          'gemini-3-flash-preview',
          'gemini-2.5-flash',
          'gemini-2.5-pro',
          'gemini-2.5-flash-lite'
        ];
      }
      
      return this.cachedModels;
    }
  }

  /**
   * Get the current model to use with automatic rotation on failures
   */
  private async getModel(): Promise<string> {
    const models = await this.getAvailableModels();
    return models[this.currentModelIndex];
  }

  /**
   * Rotate to the next available model
   */
  private async rotateModel(): Promise<void> {
    const models = await this.getAvailableModels();
    const previousModel = models[this.currentModelIndex];
    this.currentModelIndex = (this.currentModelIndex + 1) % models.length;
    const newModel = models[this.currentModelIndex];

    logger.info(`[Gemini] Model rotated: ${previousModel} -> ${newModel}`);
    this.lastModelRotation = Date.now();
  }

  /**
   * Record a model failure and rotate if threshold exceeded
   */
  private async recordModelFailure(model: string, error: any): Promise<void> {
    const count = (this.modelFailureCount.get(model) || 0) + 1;
    this.modelFailureCount.set(model, count);

    const isRateLimit =
      error.response?.status === 429 || error.message?.includes("429");
    const isOverloaded =
      error.response?.status === 503 || error.message?.includes("503");

    if (isRateLimit || isOverloaded) {
      logger.warn(`[Gemini] Model ${model} is overloaded (failures: ${count})`);

      // Rotate immediately on rate limit or overload
      await this.rotateModel();
    }
  }

  /**
   * Reset failure counts periodically
   */
  private resetFailureCountsIfNeeded(): void {
    const RESET_INTERVAL = 5 * 60 * 1000; // 5 minutes
    if (Date.now() - this.lastModelRotation > RESET_INTERVAL) {
      this.modelFailureCount.clear();
      logger.info("[Gemini] Failure counts reset");
    }
  }

  async generate(
    prompt: string,
    retries: number = 3,
    maxOutputTokens: number = 512,
  ): Promise<{ content: string; tokensUsed?: number }> {
    this.resetFailureCountsIfNeeded();
    const API_KEY = this.getApiKey();

    for (let attempt = 0; attempt <= retries; attempt++) {
      const MODEL = await this.getModel();
      logger.info(
        `[Gemini] Generating content with model: ${MODEL} (attempt ${attempt + 1}/${retries + 1})`,
      );

      try {
        const startTime = Date.now();
        const response = await axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
          {
            contents: [
              {
                parts: [
                  {
                    text: prompt,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.7,
              topP: 0.9,
              topK: 40,
              maxOutputTokens,
            },
          },
          {
            timeout: 60000, // 1 minute timeout
            headers: {
              "Content-Type": "application/json",
            },
          },
        );

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        logger.info(
          `[Gemini] Generation completed in ${duration}s with model: ${MODEL}`,
        );

        const content =
          response.data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!content) {
          throw new Error("No content in Gemini response");
        }

        // Extract token usage information if available
        const usageMetadata = response.data.usageMetadata;
        const tokensUsed = usageMetadata?.totalTokenCount || usageMetadata?.candidatesTokenCount;

        // Debug token extraction
        logger.info('[Gemini] Token usage extracted', {
          usageMetadata: usageMetadata ? {
            totalTokenCount: usageMetadata.totalTokenCount,
            candidatesTokenCount: usageMetadata.candidatesTokenCount,
            promptTokenCount: usageMetadata.promptTokenCount
          } : null,
          extractedTokens: tokensUsed,
          tokensType: typeof tokensUsed
        });

        // Success - reset failure count for this model
        this.modelFailureCount.set(MODEL, 0);

        return {
          content,
          tokensUsed
        };
      } catch (error: any) {
        const status = error.response?.status;
        const isRateLimit = status === 429;
        const isOverloaded = status === 503;
        const isLastAttempt = attempt === retries;

        logger.error("[Gemini] Generation failed", {
          model: MODEL,
          attempt: attempt + 1,
          maxAttempts: retries + 1,
          error: error.message,
          code: error.code,
          status,
        });

        // Record failure and potentially rotate model
        await this.recordModelFailure(MODEL, error);

        // If rate limited or overloaded and not last attempt, wait and retry with new model
        if ((isRateLimit || isOverloaded) && !isLastAttempt) {
          const waitTime = Math.pow(2, attempt) * 1000; // Exponential backoff: 1s, 2s, 4s, 8s
          logger.info(
            `[Gemini] ${isRateLimit ? "Rate limited" : "Service overloaded"}. Waiting ${waitTime}ms before retry with next model...`,
          );
          await new Promise((resolve) => setTimeout(resolve, waitTime));
          continue;
        }

        // If last attempt, provide user-friendly error messages
        if (isLastAttempt) {
          if (isRateLimit) {
            throw new Error(
              "AI service is currently busy. Please try again in a few moments.",
            );
          } else if (status === 400) {
            throw new Error(
              "Invalid request to AI service. Please check your input.",
            );
          } else if (status === 403) {
            throw new Error(
              "AI service access denied. Please contact support.",
            );
          } else if (status === 500 || isOverloaded) {
            throw new Error(
              "AI service is temporarily unavailable. Please try again later.",
            );
          } else {
            throw new Error(`Failed to generate content: ${error.message}`);
          }
        }
      }
    }

    throw new Error(
      "Failed to generate content after multiple attempts with all available models",
    );
  }

  async chat(
    messages: { role: string; content: string }[],
    maxOutputTokens: number = 256,
  ): Promise<{ content: string; tokensUsed?: number }> {
    this.resetFailureCountsIfNeeded();
    const API_KEY = this.getApiKey();
    const MODEL = await this.getModel();

    logger.info(
      `[Gemini] Chat request with ${messages.length} messages using model: ${MODEL}`,
    );

    try {
      const startTime = Date.now();

      // Convert messages to Gemini format
      // Gemini doesn't support 'system' role, so we'll prepend system message to first user message
      const systemMessage = messages.find((m) => m.role === "system");
      const otherMessages = messages.filter((m) => m.role !== "system");

      let contents;
      if (systemMessage && otherMessages.length > 0) {
        // Prepend system message to first user message
        const firstUserIndex = otherMessages.findIndex(
          (m) => m.role === "user",
        );
        if (firstUserIndex !== -1) {
          otherMessages[firstUserIndex] = {
            ...otherMessages[firstUserIndex],
            content: `${systemMessage.content}\n\n${otherMessages[firstUserIndex].content}`,
          };
        }
        contents = otherMessages.map((msg) => ({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }],
        }));
      } else {
        contents = otherMessages.map((msg) => ({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }],
        }));
      }

      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
        {
          contents,
          generationConfig: {
            temperature: 0.7,
            topP: 0.9,
            topK: 40,
            maxOutputTokens,
          },
        },
        {
          timeout: 60000, // 1 minute timeout
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info(
        `[Gemini] Chat completed in ${duration}s with model: ${MODEL}`,
      );

      const content = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) {
        throw new Error("No content in Gemini response");
      }

      // Extract token usage information if available
      const usageMetadata = response.data.usageMetadata;
      const tokensUsed = usageMetadata?.totalTokenCount || usageMetadata?.candidatesTokenCount;

      // Debug token extraction
      logger.info('[Gemini] Chat token usage extracted', {
        usageMetadata: usageMetadata ? {
          totalTokenCount: usageMetadata.totalTokenCount,
          candidatesTokenCount: usageMetadata.candidatesTokenCount,
          promptTokenCount: usageMetadata.promptTokenCount
        } : null,
        extractedTokens: tokensUsed,
        tokensType: typeof tokensUsed
      });

      // Success - reset failure count
      this.modelFailureCount.set(MODEL, 0);

      return {
        content,
        tokensUsed
      };
    } catch (error: any) {
      logger.error("[Gemini] Chat failed", {
        model: MODEL,
        error: error.message,
        code: error.code,
        status: error.response?.status,
      });

      // Record failure and rotate model
      await this.recordModelFailure(MODEL, error);

      throw new Error(`Failed to chat with Gemini: ${error.message}`);
    }
  }

  /**
   * Stream chat with Gemini
   * Gets full response then streams it word by word (no empty spaces)
   */
  async chatStream(
    messages: { role: string; content: string }[],
    maxOutputTokens: number = 256,
    onChunk?: (chunk: string) => void,
  ): Promise<{ tokensUsed?: number }> {
    this.resetFailureCountsIfNeeded();
    const API_KEY = this.getApiKey();
    const MODEL = await this.getModel();

    logger.info(
      `[Gemini] Chat stream request with ${messages.length} messages using model: ${MODEL}`,
    );

    try {
      const startTime = Date.now();

      // Convert messages to Gemini format
      const systemMessage = messages.find((m) => m.role === "system");
      const otherMessages = messages.filter((m) => m.role !== "system");

      let contents;
      if (systemMessage && otherMessages.length > 0) {
        const firstUserIndex = otherMessages.findIndex(
          (m) => m.role === "user",
        );
        if (firstUserIndex !== -1) {
          otherMessages[firstUserIndex] = {
            ...otherMessages[firstUserIndex],
            content: `${systemMessage.content}\n\n${otherMessages[firstUserIndex].content}`,
          };
        }
        contents = otherMessages.map((msg) => ({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }],
        }));
      } else {
        contents = otherMessages.map((msg) => ({
          role: msg.role === "user" ? "user" : "model",
          parts: [{ text: msg.content }],
        }));
      }

      // Use regular endpoint to get full response
      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${API_KEY}`,
        {
          contents,
          generationConfig: {
            temperature: 0.7,
            topP: 0.9,
            topK: 40,
            maxOutputTokens,
          },
        },
        {
          timeout: 60000,
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      const content = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) {
        throw new Error("No content in Gemini response");
      }

      // Stream the content word by word, preserving single spaces between words
      if (onChunk) {
        // Split by word boundaries but keep track of spaces
        const words = content.split(/\s+/);
        
        for (let i = 0; i < words.length; i++) {
          const word = words[i];
          if (word) {
            // Send word
            onChunk(word);
            // Add space after word (except for last word)
            if (i < words.length - 1) {
              onChunk(' ');
            }
            // Small delay between words for typing effect
            await new Promise(resolve => setTimeout(resolve, 30));
          }
        }
      }

      // Extract token usage
      const usageMetadata = response.data.usageMetadata;
      const tokensUsed = usageMetadata?.totalTokenCount || usageMetadata?.candidatesTokenCount;

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info(
        `[Gemini] Chat stream completed in ${duration}s with model: ${MODEL}`,
      );
      
      // Success - reset failure count
      this.modelFailureCount.set(MODEL, 0);
      
      return { tokensUsed };
    } catch (error: any) {
      logger.error("[Gemini] Chat stream failed", {
        model: MODEL,
        error: error.message,
        code: error.code,
        status: error.response?.status,
      });

      // Record failure and rotate model
      await this.recordModelFailure(MODEL, error);

      throw new Error(`Failed to stream chat with Gemini: ${error.message}`);
    }
  }

  /**
   * Upload a file to Gemini File API for processing
   * Uses the Files API for better document understanding
   * @param filePath - Path to the file to upload
   * @param mimeType - MIME type of the file (e.g., 'application/pdf')
   * @param displayName - Optional display name for the file
   * @returns File object with URI that can be used in generate requests
   */
  async uploadFile(
    filePath: string,
    mimeType: string,
    displayName?: string,
  ): Promise<{ uri: string; name: string; mimeType: string }> {
    try {
      logger.info(
        `[Gemini File API] Uploading file: ${displayName || filePath}`,
      );
      const startTime = Date.now();

      // Read file as buffer
      const fileBuffer = fs.readFileSync(filePath);

      // Upload using REST API directly (more reliable than SDK for large files)
      const API_KEY = this.getApiKey();
      const fileName = displayName || filePath.split("/").pop() || "document";

      // Step 1: Initialize resumable upload
      const initResponse = await axios.post(
        `https://generativelanguage.googleapis.com/upload/v1beta/files`,
        {
          file: {
            display_name: fileName,
          },
        },
        {
          headers: {
            "X-Goog-Upload-Protocol": "resumable",
            "X-Goog-Upload-Command": "start",
            "X-Goog-Upload-Header-Content-Length": fileBuffer.length.toString(),
            "X-Goog-Upload-Header-Content-Type": mimeType,
            "Content-Type": "application/json",
            "x-goog-api-key": API_KEY,
          },
        },
      );

      const uploadUrl = initResponse.headers["x-goog-upload-url"];
      if (!uploadUrl) {
        logger.error("[Gemini File API] No upload URL in response", {
          headers: initResponse.headers,
          data: initResponse.data,
        });
        throw new Error("No upload URL received from Gemini");
      }

      // Step 2: Upload the actual file
      const uploadResponse = await axios.post(uploadUrl, fileBuffer, {
        headers: {
          "Content-Length": fileBuffer.length.toString(),
          "X-Goog-Upload-Offset": "0",
          "X-Goog-Upload-Command": "upload, finalize",
        },
      });

      const fileData = uploadResponse.data.file;

      if (!fileData || !fileData.uri || !fileData.name) {
        logger.error("[Gemini File API] Invalid file data in response", {
          fileData,
          fullResponse: uploadResponse.data,
        });
        throw new Error("Invalid file data received from Gemini");
      }

      // Step 3: Wait for file to be processed (ACTIVE state)
      const fileInfo = await this.waitForFileProcessing(fileData.name, API_KEY);

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info(
        `[Gemini File API] File uploaded and processed in ${duration}s`,
        {
          uri: fileInfo.uri,
          name: fileInfo.name,
          mimeType: fileInfo.mimeType,
          state: fileInfo.state,
        },
      );

      return {
        uri: fileInfo.uri,
        name: fileInfo.name,
        mimeType: fileInfo.mimeType,
      };
    } catch (error: any) {
      logger.error("[Gemini File API] File upload failed", {
        error: error.message,
        response: error.response?.data,
        status: error.response?.status,
        filePath,
      });
      throw new Error(`Failed to upload file to Gemini: ${error.message}`);
    }
  }

  /**
   * Wait for file to be processed by Gemini (reach ACTIVE state)
   * @param fileName - Name of the file (e.g., "files/abc123")
   * @param apiKey - API key
   * @returns File info when ready
   */
  private async waitForFileProcessing(
    fileName: string,
    apiKey: string,
    maxWaitTime: number = 60000,
  ): Promise<any> {
    const startTime = Date.now();
    const pollInterval = 2000; // Check every 2 seconds

    while (Date.now() - startTime < maxWaitTime) {
      try {
        const response = await axios.get(
          `https://generativelanguage.googleapis.com/v1beta/${fileName}`,
          {
            headers: {
              "x-goog-api-key": apiKey,
            },
          },
        );

        const fileInfo = response.data;
        logger.info(`[Gemini File API] File state: ${fileInfo.state}`);

        if (fileInfo.state === "ACTIVE") {
          return fileInfo;
        } else if (fileInfo.state === "FAILED") {
          throw new Error(
            `File processing failed: ${fileInfo.error?.message || "Unknown error"}`,
          );
        }

        // Wait before next poll
        await new Promise((resolve) => setTimeout(resolve, pollInterval));
      } catch (error: any) {
        logger.error("[Gemini File API] Error checking file status", {
          error: error.message,
          fileName,
        });
        throw error;
      }
    }

    throw new Error(
      "File processing timeout - file did not reach ACTIVE state",
    );
  }

  /**
   * Upload PDF file directly to Gemini for AI question generation
   * @param filePath - Path to the PDF file
   * @returns File URI and metadata for use with AI generation
   */
  async uploadPdfForAiQuestionGeneration(
    filePath: string,
  ): Promise<{ uri: string; name: string; mimeType: string }> {
    return this.uploadFile(
      filePath,
      "application/pdf",
      "question-generation-pdf",
    );
  }

  /**
   * Process a document using Gemini File API with file search capability
   * @param fileUri - URI of the uploaded file from uploadFile()
   * @param fileMimeType - MIME type of the file
   * @param prompt - Prompt to process the document
   * @param maxOutputTokens - Maximum tokens in response
   * @returns Generated content
   */
  async processDocumentWithFileSearch(
    fileUri: string,
    fileMimeType: string,
    prompt: string,
    maxOutputTokens: number = 2048,
  ): Promise<{ content: string; tokensUsed?: number }> {
    this.resetFailureCountsIfNeeded();
    const MAX_RETRIES = 3;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const MODEL = await this.getModel();
      
      logger.info(`[Gemini File API] Processing document with model: ${MODEL} (attempt ${attempt + 1}/${MAX_RETRIES})`, {
        fileUri,
        fileMimeType,
        promptLength: prompt.length,
      });

      try {
        const startTime = Date.now();

        const model = this.genAI.getGenerativeModel({
          model: MODEL,
          safetySettings: [
            {
              category: HarmCategory.HARM_CATEGORY_HARASSMENT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
              category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
              category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
            {
              category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
              threshold: HarmBlockThreshold.BLOCK_NONE,
            },
          ],
          generationConfig: {
            maxOutputTokens,
            temperature: 0.4,
          },
        });

        const result = await model.generateContent([
          {
            fileData: {
              mimeType: fileMimeType,
              fileUri: fileUri,
            },
          },
          { text: prompt },
        ]);

        const response = result.response;
        const text = response.text();

        const usageMetadata = response.usageMetadata;
        const tokensUsed = usageMetadata?.totalTokenCount || usageMetadata?.candidatesTokenCount;

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        logger.info(
          `[Gemini File API] ✅ Document processed successfully in ${duration}s with model: ${MODEL}`,
          {
            tokensUsed,
            textLength: text?.length || 0,
          }
        );

        if (!text) {
          throw new Error("No content in Gemini response");
        }

        this.modelFailureCount.set(MODEL, 0);

        return {
          content: text,
          tokensUsed
        };
      } catch (error: any) {
        const isLastAttempt = attempt === MAX_RETRIES - 1;
        const isOverloaded = error.message?.includes("503") || error.message?.includes("overloaded");
        const isRecitation = error.message?.includes("RECITATION");
        const isRateLimit = error.message?.includes("429") || error.message?.includes("RESOURCE_EXHAUSTED");

        logger.error("[Gemini File API] ❌ Document processing failed", {
          model: MODEL,
          attempt: attempt + 1,
          maxAttempts: MAX_RETRIES,
          error: error.message,
          errorType: isRecitation ? 'RECITATION' : isOverloaded ? 'OVERLOADED' : isRateLimit ? 'RATE_LIMIT' : 'OTHER',
        });

        await this.recordModelFailure(MODEL, error);

        if (!isLastAttempt) {
          const waitTime = Math.pow(2, attempt) * 1000;
          logger.info(`[Gemini] 🔄 Retrying with next model after ${waitTime}ms...`);
          await new Promise((resolve) => setTimeout(resolve, waitTime));
          continue;
        }

        if (isRecitation) {
          throw new Error("Unable to extract text from this image. The content may be protected. Please try a different image.");
        } else if (isOverloaded || isRateLimit) {
          throw new Error("AI service is currently busy. Please try again in a few moments.");
        }
        
        throw new Error(`Failed to process document: ${error.message}`);
      }
    }

    throw new Error("Failed to process document after all retries");
  }

  /**
   * Delete a file from Gemini File API
   * @param fileName - Name of the file to delete (from upload response)
   */
  async deleteFile(fileName: string): Promise<void> {
    try {
      const API_KEY = this.getApiKey();

      await axios.delete(
        `https://generativelanguage.googleapis.com/v1beta/${fileName}`,
        {
          headers: {
            "x-goog-api-key": API_KEY,
          },
        },
      );

      logger.info(`[Gemini File API] File deleted: ${fileName}`);
    } catch (error: any) {
      logger.error("[Gemini File API] File deletion failed", {
        error: error.message,
        fileName,
      });
      // Don't throw - deletion failures shouldn't break the flow
    }
  }

  /**
   * Get current model being used
   */
  async getCurrentModel(): Promise<string> {
    return await this.getModel();
  }

  /**
   * Get model statistics
   */
  async getModelStats(): Promise<{ model: string; failures: number }[]> {
    const models = await this.getAvailableModels();
    return models.map((model) => ({
      model,
      failures: this.modelFailureCount.get(model) || 0,
    }));
  }

  /**
   * Clear model cache to force refresh from database
   * Useful after configuration updates
   */
  clearModelCache(): void {
    this.cachedModels = null;
    this.lastModelFetch = 0;
    logger.info('[Gemini] Model cache cleared');
  }
}

export default new GeminiService();
