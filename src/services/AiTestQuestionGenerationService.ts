import aiOrchestrationService from "./AIOrchestrationService";
import geminiService from "./GeminiService";
import logger from "../utils/logger";
import { QuestionType } from "../entities/Questions";
import { trackTokens, AI_FEATURES } from '../utils/tokenTracking';

export interface TestQuestionGenerationInput {
  pdfText: string;
  topic: string;
  numberOfQuestions: number;
  questionType: QuestionType;
  userId?: string;
  userType?: 'STUDENT' | 'FACULTY';
}

export interface GeneratedTestQuestion {
  questionText: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

/**
 * Service for generating test questions using AI (Gemini)
 * Takes PDF content + topic and generates MCQ questions
 */
export class AiTestQuestionGenerationService {
  constructor() {
    logger.info("[AiTestQuestionGenerationService] Initialized with AIOrchestrationService (automatic provider selection and fallback)");
  }

  /**
   * Generate questions for a test based on PDF content and topic
   * @param input - Object containing pdfText, topic, and numberOfQuestions
   * @returns Array of generated questions
   * @throws Error if generation fails or validation fails
   */
  public async generateTestQuestions(
    input: TestQuestionGenerationInput,
  ): Promise<GeneratedTestQuestion[]> {
    const { pdfText, topic, numberOfQuestions, questionType, userId, userType } = input;

    logger.info(
      `[AiTestQuestionGenerationService] Starting question generation for topic: ${topic}, count: ${numberOfQuestions}`,
    );

    try {
      // Create the prompt for AI
      const prompt = this.buildPrompt(
        pdfText,
        topic,
        numberOfQuestions,
        questionType,
      );

      logger.info(
        "[AiTestQuestionGenerationService] Calling AIOrchestrationService...",
      );

      // Use AIOrchestrationService with automatic provider selection and fallback
      const response = await aiOrchestrationService.getAIResponse(prompt, 2048);

      // Track token usage if user information is provided
      if (userId && userType && response.tokensUsed) {
        await trackTokens(userId, userType, AI_FEATURES.TEST_GENERATION, response.tokensUsed);
      }

      logger.info(
        "[AiTestQuestionGenerationService] Received response from AI",
      );

      // Clean response (remove markdown code blocks if present)
      const cleanedResponse = this.cleanResponse(response.content);

      // Parse and validate response with error recovery
      let parsedResponse: any;
      try {
        parsedResponse = JSON.parse(cleanedResponse);
      } catch (parseError) {
        // Try to repair JSON
        const repairedJson = this.repairJson(cleanedResponse);
        try {
          parsedResponse = JSON.parse(repairedJson);
        } catch (repairError) {
          logger.error(
            "[AiTestQuestionGenerationService] Failed to parse JSON even after repair",
            {
              originalError: parseError,
              repairError: repairError,
            },
          );
          throw new Error(
            `Failed to parse AI response as JSON: ${parseError instanceof Error ? parseError.message : "Unknown error"}`,
          );
        }
      }

      // Ensure it's an array
      const questions = this.extractQuestionsArray(parsedResponse);

      // Validate each question
      this.validateQuestions(questions, questionType);

      // Limit to requested number
      const limitedQuestions = questions.slice(0, numberOfQuestions);

      logger.info(
        `[AiTestQuestionGenerationService] Successfully generated ${limitedQuestions.length} questions using AIOrchestrationService`,
      );

      return limitedQuestions;
    } catch (error: any) {
      logger.error(
        "[AiTestQuestionGenerationService] Question generation failed",
        {
          error: error.message,
          topic,
          numberOfQuestions,
        },
      );
      throw error;
    }
  }

  /**
   * Generate questions for a test based on PDF file uploaded to Gemini
   * @param input - Object containing fileUri, fileMimeType, topic, and numberOfQuestions
   * @returns Array of generated questions
   * @throws Error if generation fails or validation fails
   */
  public async generateTestQuestionsWithFileApi(
    fileUri: string,
    fileMimeType: string,
    topic: string,
    numberOfQuestions: number,
    questionType: QuestionType,
    userId?: string,
    userType?: 'STUDENT' | 'FACULTY'
  ): Promise<GeneratedTestQuestion[]> {
    logger.info(
      `[AiTestQuestionGenerationService] Starting file-based question generation for topic: ${topic}, count: ${numberOfQuestions}`,
    );

    try {
      // Create the prompt for AI with file reference
      const prompt = this.buildFileApiPrompt(
        topic,
        numberOfQuestions,
        questionType,
      );

      logger.info(
        "[AiTestQuestionGenerationService] Calling Gemini File API with document...",
      );

      // Use file API for document processing
      // Allocate tokens based on number of questions (max 10 questions allowed)
      // Each question needs ~600 tokens (question + 4 options + explanation)
      const maxOutputTokens = numberOfQuestions * 600;
      const response = await geminiService.processDocumentWithFileSearch(
        fileUri,
        fileMimeType,
        prompt,
        maxOutputTokens,
      );

      console.log('===> AiTestQuestionGenerationService.ts:164 ~ response', response);
      // Track token usage if user information is provided
      if (userId && userType && response.tokensUsed) {
        await trackTokens(userId, userType, AI_FEATURES.TEST_GENERATION, response.tokensUsed);
      }

      logger.info(
        "[AiTestQuestionGenerationService] Received response from Gemini File API",
      );

      // Check if response is a plain text error message (not JSON)
      const trimmedContent = response.content.trim();
      if (!trimmedContent.startsWith('[') && !trimmedContent.startsWith('{') && !trimmedContent.startsWith('```')) {
        // This is likely a plain text error message from Gemini
        logger.warn(
          "[AiTestQuestionGenerationService] Gemini returned a plain text response instead of JSON",
          { response: trimmedContent }
        );
        throw new Error(trimmedContent);
      }

      // Clean response (remove markdown code blocks if present)
      const cleanedResponse = this.cleanResponse(response.content);

      // Parse and validate response with error recovery
      let parsedResponse: any;
      try {
        parsedResponse = JSON.parse(cleanedResponse);
      } catch (parseError) {
        // Try to repair JSON
        const repairedJson = this.repairJson(cleanedResponse);
        try {
          parsedResponse = JSON.parse(repairedJson);
        } catch (repairError) {
          logger.error(
            "[AiTestQuestionGenerationService] Failed to parse JSON from File API response",
            {
              originalError: parseError,
              repairError: repairError,
            },
          );
          throw new Error(
            `Failed to parse AI response as JSON: ${parseError instanceof Error ? parseError.message : "Unknown error"}`,
          );
        }
      }

      // Ensure it's an array
      const questions = this.extractQuestionsArray(parsedResponse);

      // Validate each question
      this.validateQuestions(questions, questionType);

      // Limit to requested number
      const limitedQuestions = questions.slice(0, numberOfQuestions);

      const currentModel = await geminiService.getCurrentModel();
      logger.info(
        `[AiTestQuestionGenerationService] Successfully generated ${limitedQuestions.length} questions using File API with model: ${currentModel}`,
      );

      return limitedQuestions;
    } catch (error: any) {
      logger.error(
        "[AiTestQuestionGenerationService] File-based question generation failed",
        {
          error: error.message,
          topic,
          numberOfQuestions,
        },
      );
      throw error;
    }
  }

  /**
   * Build prompt for file API-based question generation
   * @param topic - Topic for question generation
   * @param numberOfQuestions - Number of questions to generate
   * @returns Formatted prompt string
   */
  private buildFileApiPrompt(
    topic: string,
    numberOfQuestions: number,
    questionType: QuestionType,
  ): string {
    if (questionType === QuestionType.TEXT) {
      return this.buildTextQuestionPromptForFileApi(topic, numberOfQuestions);
    }

    // default MCQ
    return this.buildMcqQuestionPromptForFileApi(topic, numberOfQuestions);
  }

  private buildTextQuestionPromptForFileApi(
    topic: string,
    numberOfQuestions: number,
  ): string {
    return `
    You are an experienced university-level examiner.

    Generate exactly ${numberOfQuestions} SUBJECTIVE (TEXT) questions
    based ONLY on the topic "${topic}" from the provided document.

    Rules:
    - Questions must require descriptive answers
    - Do NOT generate MCQs
    - Do NOT include options
    - Do NOT include answers or explanations
    - Each question should test conceptual understanding
    - Return ONLY valid JSON
    - No markdown, no extra text

    JSON FORMAT:
    [
    {
        "questionText": "Explain the concept of ..."
    }
    ]
`;
  }

  private buildMcqQuestionPromptForFileApi(
    topic: string,
    numberOfQuestions: number,
  ): string {
    return `
    You are an expert educator creating university-level MCQ questions.

    Generate exactly ${numberOfQuestions} MULTIPLE CHOICE QUESTIONS
    based ONLY on the topic "${topic}" from the provided document.

    Rules:
    - Each question must have EXACTLY 4 options
    - Only ONE correct answer
    - Randomize correct answer position
    - No repeated questions
    - Return ONLY valid JSON
    - No markdown or explanations outside JSON

    JSON FORMAT:
    [
    {
        "questionText": "What is ...?",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "Option B",
        "explanation": "Brief explanation why this is correct"
    }
    ]
`;
  }

  /**
   * Delay execution for a given number of milliseconds
   * @param ms - Milliseconds to delay
   * @returns Promise that resolves after delay
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Clean AI response by removing markdown code blocks
   * Handles formats like ```json ... ``` or ``` ... ```
   * @param response - Raw response from AI
   * @returns Cleaned JSON string
   */
  private cleanResponse(response: string): string {
    // Remove markdown code block wrappers
    let cleaned = response
      .replace(/```json\s*/g, "")
      .replace(/```\s*/g, "")
      .trim();
    return cleaned;
  }

  /**
   * Repair common JSON formatting issues from AI responses
   * Fixes unescaped quotes, newlines, and other common issues
   * @param jsonString - Potentially malformed JSON string
   * @returns Repaired JSON string
   */
  private repairJson(jsonString: string): string {
    let repaired = jsonString;

    // Fix unescaped newlines in strings (replace actual newlines with \n)
    // This regex finds text between quotes and replaces newlines
    repaired = repaired.replace(/: "([^"]*)"/g, (match, content) => {
      const fixed = content
        .replace(/\n/g, "\\n")
        .replace(/\r/g, "\\r")
        .replace(/\t/g, "\\t");
      return `: "${fixed}"`;
    });

    // Fix improperly escaped quotes within strings
    // Replace \" that appear within quoted strings with proper escaping
    repaired = repaired.replace(/"([^"\\]|\\.)*"/g, (match) => {
      // Already has proper escaping, return as is
      return match;
    });

    // Remove any trailing commas before closing brackets
    repaired = repaired.replace(/,\s*([}\]])/g, "$1");

    // Ensure proper spacing around colons
    repaired = repaired.replace(/:\s+/g, ": ");

    return repaired;
  }

  /**
   * Build the prompt for AI question generation
   * @param pdfText - Extracted PDF content
   * @param topic - Topic for question generation
   * @param numberOfQuestions - Number of questions to generate
   * @returns Formatted prompt string
   */
  private buildPrompt(
    pdfText: string,
    topic: string,
    numberOfQuestions: number,
    questionType: QuestionType,
  ): string {
    if (questionType === QuestionType.TEXT) {
      return this.buildTextQuestionPrompt(pdfText, topic, numberOfQuestions);
    }

    // default MCQ
    return this.buildMcqQuestionPrompt(pdfText, topic, numberOfQuestions);
  }

  /**
   * Extract questions array from parsed response
   * Handles different response formats
   * @param parsedResponse - Parsed JSON response from AI
   * @returns Array of questions
   * @throws Error if unable to extract questions array
   */
  private extractQuestionsArray(parsedResponse: any): any[] {
    // Case 1: Response is already an array
    if (Array.isArray(parsedResponse)) {
      logger.debug(
        "[AiTestQuestionGenerationService] Response is a direct array",
      );
      return parsedResponse;
    }

    // Case 2: Response has a 'questions' property
    if (
      parsedResponse &&
      parsedResponse.questions &&
      Array.isArray(parsedResponse.questions)
    ) {
      logger.debug(
        '[AiTestQuestionGenerationService] Response has "questions" property',
      );
      return parsedResponse.questions;
    }

    // Case 3: Try to find any array in the object values
    if (typeof parsedResponse === "object" && parsedResponse !== null) {
      const firstArray = Object.values(parsedResponse).find((val) =>
        Array.isArray(val),
      );
      if (firstArray) {
        logger.debug(
          "[AiTestQuestionGenerationService] Found array in object values",
        );
        return firstArray as any[];
      }
    }

    throw new Error(
      "Invalid response format from AI: Could not extract questions array",
    );
  }

  /**
   * Validate that all questions have required fields and proper structure
   * @param questions - Array of questions to validate
   * @throws Error if validation fails
   */
  private validateQuestions(
    questions: any[],
    questionType: QuestionType,
  ): void {
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new Error("No questions generated");
    }

    questions.forEach((q, index) => {
      if (!q.questionText || typeof q.questionText !== "string") {
        throw new Error(`Question ${index + 1} missing questionText`);
      }

      if (questionType === QuestionType.MCQ) {
        if (
          !Array.isArray(q.options) ||
          q.options.length !== 4 ||
          !q.correctAnswer ||
          !q.explanation
        ) {
          throw new Error(`Invalid MCQ structure at question ${index + 1}`);
        }

        if (!q.options.includes(q.correctAnswer)) {
          throw new Error(
            `Correct answer not in options at question ${index + 1}`,
          );
        }
      }

      if (questionType === QuestionType.TEXT) {
        if (q.options || q.correctAnswer || q.explanation) {
          throw new Error(
            `TEXT question ${index + 1} should not contain options/answers`,
          );
        }
      }
    });
  }

  private buildTextQuestionPrompt(
    pdfText: string,
    topic: string,
    numberOfQuestions: number,
  ): string {
    return `
    You are an experienced university-level examiner.

    Generate exactly ${numberOfQuestions} SUBJECTIVE (TEXT) questions
    based ONLY on the topic "${topic}" from the study material below.

    Rules:
    - Questions must require descriptive answers
    - Do NOT generate MCQs
    - Do NOT include options
    - Do NOT include answers or explanations
    - Each question should test conceptual understanding
    - Return ONLY valid JSON
    - No markdown, no extra text

    JSON FORMAT:
    [
    {
        "questionText": "Explain the concept of ..."
    }
    ]

    STUDY MATERIAL:
    """
    ${pdfText}
    """
`;
  }

  private buildMcqQuestionPrompt(
    pdfText: string,
    topic: string,
    numberOfQuestions: number,
  ): string {
    return `
    You are an expert educator creating university-level MCQ questions.

    Generate exactly ${numberOfQuestions} MULTIPLE CHOICE QUESTIONS
    based ONLY on the topic "${topic}" from the study material below.

    Rules:
    - Each question must have EXACTLY 4 options
    - Only ONE correct answer
    - Randomize correct answer position
    - No repeated questions
    - Return ONLY valid JSON
    - No markdown or explanations outside JSON

    JSON FORMAT:
    [
    {
        "questionText": "What is ...?",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctAnswer": "Option B",
        "explanation": "Brief explanation why this is correct"
    }
    ]

    STUDY MATERIAL:
    """
    ${pdfText}
    """
`;
  }
}
