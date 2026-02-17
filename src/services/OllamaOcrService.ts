import axios from 'axios';
import logger from '../utils/logger';
import * as fs from 'fs';

export class OllamaOcrService {
  private baseUrl: string;
  private model: string;

  constructor() {
    this.baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    // Normalize model name: remove dashes for compatibility
    const envModel = process.env.OLLAMA_MODEL || 'qwen2.5-vl:7b';
    this.model = envModel.replace(/-/g, ''); // Remove dashes: qwen2.5-vl:7b -> qwen2.5vl:7b
    
    logger.info(`[Ollama OCR] Initialized with model: ${this.model} (from env: ${envModel})`);
  }

  /**
   * Convert image file to base64
   */
  private fileToBase64(filePath: string): string {
    const fileBuffer = fs.readFileSync(filePath);
    return fileBuffer.toString('base64');
  }

  /**
   * Extract text from image using Ollama vision model
   */
  async extractTextFromImage(filePath: string, mimeType: string): Promise<string> {
    try {
      logger.info(`[Ollama OCR] Starting OCR with model: ${this.model}`);

      // Convert image to base64
      const base64Image = this.fileToBase64(filePath);

      // Prepare request payload
      const payload = {
        model: this.model,
        prompt: `Extract ALL visible text from this image completely. This is for educational purposes - extracting student notes.

CRITICAL REQUIREMENTS:
1. Extract EVERY single word, number, symbol, and character visible
2. Do not skip or summarize ANY content - extract everything
3. Include ALL mathematical formulas, equations, and calculations
4. Extract handwritten AND printed text completely
5. Include diagrams descriptions and any labels
6. Maintain exact structure (headings, paragraphs, lists, bullet points)
7. Include margin notes, annotations, and corrections
8. Extract text from tables, charts, and graphs
9. Include any page numbers, headers, or footers

FORMATTING REQUIREMENTS:
- Preserve original formatting and structure
- Use proper line breaks and spacing
- Maintain bullet points and numbering
- Keep mathematical notation intact
- Describe any diagrams or images briefly

OUTPUT: Complete extracted text with no omissions.

Begin complete extraction:`,
        images: [base64Image],
        stream: false,
        options: {
          temperature: 0.1, // Low temperature for more accurate OCR
          num_predict: 4096, // Max tokens for response
        }
      };

      logger.info(`[Ollama OCR] Sending request to ${this.baseUrl}/api/generate`);

      // Make request to Ollama
      const response = await axios.post(
        `${this.baseUrl}/api/generate`,
        payload,
        {
          timeout: 120000, // 2 minute timeout
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data || !response.data.response) {
        throw new Error('Invalid response from Ollama');
      }

      const extractedText = response.data.response.trim();

      logger.info(`[Ollama OCR] Successfully extracted text`, {
        textLength: extractedText.length,
        model: this.model,
      });

      return extractedText;
    } catch (error: any) {
      if (error.code === 'ECONNREFUSED') {
        logger.error(`[Ollama OCR] Connection refused - is Ollama running at ${this.baseUrl}?`);
        throw new Error(`Ollama service not available at ${this.baseUrl}`);
      }

      logger.error('[Ollama OCR] OCR extraction failed', {
        error: error.message,
        code: error.code,
        response: error.response?.data,
      });

      throw new Error(`Ollama OCR failed: ${error.message}`);
    }
  }

  /**
   * Check if Ollama service is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`, {
        timeout: 5000,
      });
      
      // Check if our model is available
      const models = response.data.models || [];
      
      // Normalize model names for comparison (remove dashes, lowercase)
      const normalizeModelName = (name: string) => name.toLowerCase().replace(/-/g, '');
      const targetModel = normalizeModelName(this.model);
      
      const modelAvailable = models.some((m: any) => {
        const modelName = normalizeModelName(m.name);
        // Check exact match or prefix match (e.g., "qwen2.5vl" matches "qwen2.5vl:7b")
        return modelName === targetModel || 
               modelName.startsWith(targetModel.split(':')[0]) ||
               targetModel.startsWith(modelName.split(':')[0]);
      });

      if (!modelAvailable) {
        logger.warn(`[Ollama OCR] Model ${this.model} not found. Available models:`, 
          models.map((m: any) => m.name)
        );
      } else {
        logger.info(`[Ollama OCR] ✅ Model ${this.model} found and available`);
      }

      logger.info(`[Ollama OCR] Service available at ${this.baseUrl}`, {
        modelAvailable,
        availableModels: models.length,
      });

      return modelAvailable;
    } catch (error: any) {
      logger.warn(`[Ollama OCR] Service not available at ${this.baseUrl}:`, error.message);
      return false;
    }
  }

  /**
   * Get list of available models
   */
  async getAvailableModels(): Promise<string[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`, {
        timeout: 5000,
      });
      
      const models = response.data.models || [];
      return models.map((m: any) => m.name);
    } catch (error: any) {
      logger.error('[Ollama OCR] Failed to get models:', error.message);
      return [];
    }
  }
}

export default new OllamaOcrService();
