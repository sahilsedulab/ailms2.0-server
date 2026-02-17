import GeminiService from "./GeminiService";
import OllamaOcrService from "./OllamaOcrService";
import logger from "../utils/logger";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

export class OcrService {
  /**
   * Calculate content-based hash of an image file
   * This strips metadata and normalizes the image for consistent hashing
   */
  private async calculateContentHash(filePath: string, mimeType: string): Promise<string> {
    try {
      // For now, we'll use a simpler approach:
      // 1. Read file buffer
      // 2. Strip common metadata patterns
      // 3. Hash the content
      
      const fileBuffer = fs.readFileSync(filePath);
      
      // Create hash of file content
      // For images, we hash the raw pixel data
      const hashSum = crypto.createHash('sha256');
      
      // For JPEG/JPG, try to skip EXIF data (starts after FFD8 marker)
      if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
        // Simple EXIF stripping: Find FFD9 (end of JPEG) and hash main content
        // This is a simplified approach - for production, use sharp library
        const contentStart = this.findJpegContentStart(fileBuffer);
        hashSum.update(fileBuffer.slice(contentStart));
      } else {
        // For PNG, GIF, WebP - hash entire file (they have less metadata issues)
        hashSum.update(fileBuffer);
      }
      
      const hash = hashSum.digest('hex');
      logger.info(`[OCR] Content hash calculated: ${hash.substring(0, 16)}...`);
      return hash;
    } catch (error: any) {
      logger.warn(`[OCR] Content hash failed, falling back to file hash: ${error.message}`);
      // Fallback to simple file hash
      return this.calculateFileHash(filePath);
    }
  }

  /**
   * Find the start of actual JPEG content (skip EXIF metadata)
   */
  private findJpegContentStart(buffer: Buffer): number {
    // JPEG markers:
    // FFD8 = Start of Image
    // FFE0-FFEF = Application markers (including EXIF)
    // FFDB = Define Quantization Table (actual image data starts here)
    
    let offset = 0;
    
    // Skip past EXIF and other metadata
    while (offset < buffer.length - 1) {
      if (buffer[offset] === 0xFF) {
        const marker = buffer[offset + 1];
        
        // If we hit actual image data markers, stop here
        if (marker === 0xDB || marker === 0xC0 || marker === 0xC2) {
          return offset;
        }
        
        // Skip this marker segment
        if (marker >= 0xE0 && marker <= 0xEF) {
          // Application marker - skip it
          const segmentLength = buffer.readUInt16BE(offset + 2);
          offset += 2 + segmentLength;
        } else {
          offset += 2;
        }
      } else {
        offset++;
      }
      
      // Safety: don't scan more than first 64KB (EXIF is usually in first few KB)
      if (offset > 65536) break;
    }
    
    return 0; // Fallback to start if we can't find content
  }

  /**
   * Calculate simple SHA-256 hash of a file (fallback)
   */
  private calculateFileHash(filePath: string): string {
    const fileBuffer = fs.readFileSync(filePath);
    const hashSum = crypto.createHash('sha256');
    hashSum.update(fileBuffer);
    return hashSum.digest('hex');
  }

  /**
   * Check if we have cached OCR result for this file hash
   */
  private async getCachedOcrResult(fileHash: string): Promise<string | null> {
    try {
      // Import dynamically to avoid initialization issues
      const { StudentNoteRepository } = await import("../repositories/StudentNoteRepository");
      
      // Find any processed note with the same file hash
      const cachedNote = await StudentNoteRepository.findOne({
        where: {
          fileHash: fileHash,
          isProcessed: true
        },
        order: {
          createdAt: 'DESC' // Get most recent
        }
      });

      if (cachedNote && cachedNote.extractedText) {
        logger.info(`[OCR] 🎯 Cache hit for file hash: ${fileHash.substring(0, 16)}...`);
        return cachedNote.extractedText;
      }

      return null;
    } catch (error: any) {
      logger.warn(`[OCR] Cache lookup failed: ${error.message}`);
      return null;
    }
  }

  /**
   * Extract text from an image using Gemini Vision API with content-based caching
   * @param filePath - Path to the image file
   * @param mimeType - MIME type of the image
   * @param noteId - Optional note ID to update with hash
   * @returns Extracted text
   */
  async extractTextFromFile(
    filePath: string,
    mimeType: string,
    noteId?: string
  ): Promise<string> {
    try {
      logger.info(`[OCR] Starting text extraction from image: ${filePath}`);

      // Check if file exists
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      // Support images only
      if (!mimeType.startsWith("image/")) {
        throw new Error(`Unsupported file type: ${mimeType}. Only image files are supported.`);
      }

      // Calculate content-based hash for better caching
      const fileHash = await this.calculateContentHash(filePath, mimeType);
      logger.info(`[OCR] Content-based hash: ${fileHash.substring(0, 16)}...`);

      // Update note with file hash if noteId provided
      if (noteId) {
        try {
          const { StudentNoteRepository } = await import("../repositories/StudentNoteRepository");
          await StudentNoteRepository.update(noteId, { fileHash });
          logger.info(`[OCR] Updated note ${noteId} with content hash`);
        } catch (error: any) {
          logger.warn(`[OCR] Failed to update note with hash: ${error.message}`);
        }
      }

      // Check cache first
      const cachedResult = await this.getCachedOcrResult(fileHash);
      if (cachedResult) {
        logger.info(`[OCR] ⚡ Returning cached result (${cachedResult.length} chars) - API call saved!`);
        return cachedResult;
      }

      // No cache hit, perform OCR
      logger.info(`[OCR] 🔄 No cache hit, performing fresh OCR (API call)`);
      return await this.extractTextFromImage(filePath, mimeType);
    } catch (error: any) {
      logger.error("[OCR] Text extraction failed", {
        error: error.message,
        filePath,
        mimeType,
      });
      throw new Error(`Failed to extract text: ${error.message}`);
    }
  }

  /**
   * Extract text from an image using Ollama (primary) with Gemini fallback
   */
  private async extractTextFromImage(
    filePath: string,
    mimeType: string
  ): Promise<string> {
    // Try Ollama first
    try {
      logger.info(`[OCR] 🤖 Attempting OCR with Ollama (primary)`);
      
      // Check if Ollama is available
      const ollamaAvailable = await OllamaOcrService.isAvailable();
      
      if (ollamaAvailable) {
        const result = await OllamaOcrService.extractTextFromImage(filePath, mimeType);
        logger.info(`[OCR] ✅ Ollama OCR successful (${result.length} chars)`);
        return result;
      } else {
        logger.warn(`[OCR] ⚠️ Ollama not available, falling back to Gemini`);
      }
    } catch (ollamaError: any) {
      logger.warn(`[OCR] ⚠️ Ollama OCR failed, falling back to Gemini:`, {
        error: ollamaError.message
      });
    }

    // Fallback to Gemini
    logger.info(`[OCR] 🔄 Using Gemini as fallback`);
    return await this.extractTextFromImageGemini(filePath, mimeType);
  }

  /**
   * Extract text from an image using Gemini Vision (fallback)
   */
  private async extractTextFromImageGemini(
    filePath: string,
    mimeType: string
  ): Promise<string> {
    let fileData: any = null;
    
    try {
      // Upload file to Gemini
      fileData = await GeminiService.uploadFile(
        filePath,
        mimeType,
        path.basename(filePath)
      );

      // Create improved prompt for OCR
      const prompt = `Extract ALL visible text from this image completely. This is for educational purposes - extracting student notes.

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

Begin complete extraction:`;

      // Process with Gemini with retry logic (3 attempts)
      const result = await this.processWithRetry(
        fileData.uri,
        fileData.mimeType,
        prompt,
        16384 // Increased token limit for complete extraction
      );

      logger.info(`[OCR] Successfully extracted text from image`, {
        filePath,
        textLength: result.content.length,
      });

      return result.content;
    } catch (error: any) {
      logger.error("[OCR] Image text extraction failed", {
        error: error.message,
        filePath,
      });
      throw error;
    } finally {
      // Clean up uploaded file from Gemini
      if (fileData?.name) {
        try {
          await GeminiService.deleteFile(fileData.name);
        } catch (cleanupError) {
          logger.warn("[OCR] Failed to cleanup Gemini file", { fileName: fileData.name });
        }
      }
    }
  }

  /**
   * Extract text from a PDF using Gemini File API
   */
  private async extractTextFromPdf(filePath: string): Promise<string> {
    let fileData: any = null;
    
    try {
      // Upload PDF to Gemini
      fileData = await GeminiService.uploadFile(
        filePath,
        "application/pdf",
        path.basename(filePath)
      );

      // Create improved prompt for PDF OCR
      const prompt = `Extract ALL text content from this PDF document completely. This is for educational purposes - extracting student study materials.

CRITICAL REQUIREMENTS:
1. Extract text from EVERY SINGLE PAGE - do not skip any pages
2. Extract EVERY word, sentence, paragraph, and section
3. Include ALL mathematical formulas, equations, tables, and diagrams
4. Maintain exact document structure (headings, bullet points, numbering)
5. Include page numbers and any headers/footers
6. Extract any handwritten annotations or margin notes
7. Include table of contents, references, and appendices if present
8. Do not summarize or truncate - extract EVERYTHING

FORMATTING REQUIREMENTS:
- Use "=== PAGE X ===" to separate pages
- Preserve original formatting (bold, italic, bullet points)
- Keep mathematical notation intact
- Maintain table structures
- Include all citations and references

OUTPUT: Complete extracted text with no omissions or summaries.

Begin complete extraction:`;

      // Process with Gemini with retry logic - increased token limit for full PDFs
      const result = await this.processWithRetry(
        fileData.uri,
        fileData.mimeType,
        prompt,
        32768 // Increased token limit for complete PDF extraction
      );

      logger.info(`[OCR] Successfully extracted text from PDF`, {
        filePath,
        textLength: result.content.length,
      });

      return result.content;
    } catch (error: any) {
      logger.error("[OCR] PDF text extraction failed", {
        error: error.message,
        filePath,
      });
      throw error;
    } finally {
      // Clean up uploaded file from Gemini
      if (fileData?.name) {
        try {
          await GeminiService.deleteFile(fileData.name);
        } catch (cleanupError) {
          logger.warn("[OCR] Failed to cleanup Gemini file", { fileName: fileData.name });
        }
      }
    }
  }

  /**
   * Process document with retry logic and model rotation
   */
  private async processWithRetry(
    fileUri: string,
    mimeType: string,
    prompt: string,
    maxTokens: number,
    maxRetries: number = 3
  ): Promise<{ content: string }> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const result = await GeminiService.processDocumentWithFileSearch(
          fileUri,
          mimeType,
          prompt,
          maxTokens
        );
        return result;
      } catch (error: any) {
        const isLastAttempt = attempt === maxRetries - 1;
        
        if (isLastAttempt) {
          throw error;
        }

        // Wait before retry with exponential backoff
        const waitTime = Math.pow(2, attempt) * 1000;
        logger.warn(`[OCR] Retry attempt ${attempt + 1}/${maxRetries} after ${waitTime}ms`, {
          error: error.message
        });
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }

    throw new Error("Failed after all retry attempts");
  }
}

export default new OcrService();
