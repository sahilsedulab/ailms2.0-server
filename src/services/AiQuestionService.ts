import aiOrchestrationService from './AIOrchestrationService';
import logger from '../utils/logger';
import { trackTokens, AI_FEATURES } from '../utils/tokenTracking';

// Define the expected interface for type safety
export interface AIQuestion {
    questionText: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
}

export class AiQuestionService {
    constructor() {
        logger.info(`[AiQuestionService] Initialized with AIOrchestrationService (automatic provider selection and fallback)`);
    }

    /**
     * Main orchestration method: Uses AIOrchestrationService for automatic provider selection and fallback
     */
    public async generateChallengeQuestions(
        subject: string, 
        topic: string, 
        userId?: string, 
        userType?: 'STUDENT' | 'FACULTY'
    ): Promise<AIQuestion[]> {
        const targetQuestionCount = 10;
        const maxRetries = 5; // Increased retries with smaller batches
        const tokenLimit = 8192; // Standard token limit with retry-based recovery
        let allQuestions: AIQuestion[] = [];
        let totalTokensUsed = 0; // Accumulate tokens across all attempts
        let lastError: Error | null = null;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            const remainingQuestions = targetQuestionCount - allQuestions.length;
            
            if (remainingQuestions <= 0) {
                logger.info(`[AiQuestionService] Already have ${allQuestions.length} questions, stopping retries`);
                break;
            }

            // Create dynamic prompt based on remaining questions needed
            const prompt = this.createPrompt(subject, topic, remainingQuestions, allQuestions, attempt);
            
            // Calculate adjusted count for logging
            const adjustedCount = attempt === 1 ? remainingQuestions : 
                                 attempt === 2 ? Math.min(remainingQuestions, 5) :
                                 attempt === 3 ? Math.min(remainingQuestions, 3) :
                                 Math.min(remainingQuestions, 2);

            try {
                logger.info(`[AiQuestionService] Generating ${adjustedCount}/${remainingQuestions} questions for ${subject}/${topic} (attempt ${attempt}/${maxRetries}, total collected: ${allQuestions.length}, token limit: ${tokenLimit})`);
                
                const response = await aiOrchestrationService.getAIResponse(prompt, tokenLimit);
                
                // Accumulate token usage but don't track yet
                if (response.tokensUsed) {
                    totalTokensUsed += response.tokensUsed;
                }

                const newQuestions = this.parseAIResponse(response.content, remainingQuestions);
                
                // Add new questions to our collection, avoiding duplicates
                const uniqueNewQuestions = this.filterUniqueQuestions(newQuestions, allQuestions);
                allQuestions.push(...uniqueNewQuestions);
                
                logger.info(`[AiQuestionService] Generated ${newQuestions.length} questions, ${uniqueNewQuestions.length} unique. Total: ${allQuestions.length}/${targetQuestionCount}`);
                
                // If we have enough questions, we're done
                if (allQuestions.length >= targetQuestionCount) {
                    logger.info(`[AiQuestionService] Successfully generated ${allQuestions.length} questions on attempt ${attempt}`);
                    
                    // Track total token usage only once at the end
                    if (userId && userType && totalTokensUsed > 0) {
                        await trackTokens(userId, userType, AI_FEATURES.AI_GAME, totalTokensUsed);
                        logger.info(`[AiQuestionService] Tracked ${totalTokensUsed} total tokens for question generation`);
                    }
                    
                    // Log final question set for debugging
                    logger.info(`[AiQuestionService] Final question set: ${allQuestions.length} questions generated`);
                    allQuestions.forEach((q, index) => {
                        logger.debug(`[AiQuestionService] Question ${index + 1}: ${q.questionText.substring(0, 50)}...`);
                    });
                    
                    // Return exactly 10 questions
                    return allQuestions.slice(0, targetQuestionCount);
                }
                
            } catch (error: any) {
                lastError = error;
                logger.warn(`[AiQuestionService] Attempt ${attempt}/${maxRetries} failed for ${subject}/${topic}: ${error.message}. Current questions: ${allQuestions.length}/${targetQuestionCount}`);
                
                // Log more details for mathematical topics
                const isMathTopic = subject.toLowerCase().includes('math') || topic.toLowerCase().includes('equation');
                if (isMathTopic) {
                    logger.warn(`[AiQuestionService] Mathematical topic detected. This might be due to complex LaTeX formatting or special characters in the response.`);
                }
                
                // Continue to next attempt if we have more retries
                if (attempt < maxRetries) {
                    continue;
                }
            }
        }

        // STRICT CHECK: Only return results if we have exactly 10 questions
        if (allQuestions.length >= targetQuestionCount) {
            logger.info(`[AiQuestionService] Successfully generated ${targetQuestionCount} questions after ${maxRetries} attempts`);
            
            // Track total token usage for successful generation
            if (userId && userType && totalTokensUsed > 0) {
                await trackTokens(userId, userType, AI_FEATURES.AI_GAME, totalTokensUsed);
                logger.info(`[AiQuestionService] Tracked ${totalTokensUsed} total tokens for complete question generation`);
            }
            
            return allQuestions.slice(0, targetQuestionCount);
        }

        // If we don't have enough questions, fail completely
        logger.error(`[AiQuestionService] Failed to generate required ${targetQuestionCount} questions for ${subject}/${topic}. Only generated ${allQuestions.length} questions after ${maxRetries} attempts`, lastError);
        throw new Error(`Failed to generate ${targetQuestionCount} questions. Only ${allQuestions.length} questions were generated. Please try again.`);
    }

    /**
     * Create dynamic prompt based on remaining questions needed
     */
    private createPrompt(subject: string, topic: string, remainingCount: number, existingQuestions: AIQuestion[], attempt: number = 1): string {
        // Reduce question count on retries to avoid truncation
        const adjustedCount = attempt === 1 ? remainingCount : 
                             attempt === 2 ? Math.min(remainingCount, 5) :
                             attempt === 3 ? Math.min(remainingCount, 3) :
                             Math.min(remainingCount, 2); // Very small batches for later attempts
        
        // Special handling for mathematical topics
        const isMathTopic = subject.toLowerCase().includes('math') || 
                           topic.toLowerCase().includes('equation') || 
                           topic.toLowerCase().includes('algebra') ||
                           topic.toLowerCase().includes('calculus') ||
                           topic.toLowerCase().includes('geometry');
        
        let prompt = `Generate exactly ${adjustedCount} multiple-choice questions about ${subject} - ${topic}.

Return ONLY a JSON array, no other text. Each question must have:
- questionText: the question${isMathTopic ? ' (use plain text, avoid complex LaTeX)' : ''}
- options: array of exactly 4 answer choices
- correctAnswer: one of the 4 options (exact match)
- explanation: brief reason (max 15 words)

${isMathTopic ? 'For mathematical expressions, use simple notation like x^2 instead of LaTeX. Keep equations readable in plain text.' : ''}
Randomize correct answer position. University difficulty level.`;

        // If we have existing questions, add context to avoid duplicates
        if (existingQuestions.length > 0) {
            const existingTopics = existingQuestions.map(q => q.questionText.substring(0, 50)).join(', ');
            prompt += `\n\nAvoid duplicating these existing question topics: ${existingTopics}`;
        }

        prompt += `\n\nFormat:
[
  {
    "questionText": "Question here?",
    "options": ["A", "B", "C", "D"],
    "correctAnswer": "B",
    "explanation": "Brief explanation."
  }
]

Generate ${adjustedCount} questions now:`;

        return prompt.trim();
    }

    /**
     * Filter out duplicate questions based on question text similarity
     */
    private filterUniqueQuestions(newQuestions: AIQuestion[], existingQuestions: AIQuestion[]): AIQuestion[] {
        if (existingQuestions.length === 0) {
            return newQuestions;
        }

        const existingTexts = existingQuestions.map(q => q.questionText.toLowerCase().trim());
        
        return newQuestions.filter(newQ => {
            const newText = newQ.questionText.toLowerCase().trim();
            
            // Check for exact matches
            if (existingTexts.includes(newText)) {
                return false;
            }
            
            // Check for similar questions (simple similarity check)
            const isSimilar = existingTexts.some(existingText => {
                // If questions share more than 70% of words, consider them similar
                const newWords = newText.split(/\s+/);
                const existingWords = existingText.split(/\s+/);
                const commonWords = newWords.filter(word => existingWords.includes(word));
                const similarity = commonWords.length / Math.max(newWords.length, existingWords.length);
                return similarity > 0.7;
            });
            
            return !isSimilar;
        });
    }



    /**
     * Shared Parsing Logic
     * Handles Markdown code blocks, raw strings, and different JSON structures.
     */
    private parseAIResponse(rawText: string, expectedCount?: number): AIQuestion[] {
        let parsedData: any;
        
        try {
            parsedData = JSON.parse(rawText);
        } catch (parseError: any) {
            logger.warn(`[AiQuestionService] Initial JSON parse failed: ${parseError.message}`);
            logger.debug(`[AiQuestionService] Raw response length: ${rawText.length} characters`);
            logger.debug(`[AiQuestionService] Raw response preview: ${rawText.substring(0, 200)}...`);
            
            // Try to fix common JSON issues
            let cleanedText = rawText;
            
            // Remove markdown code blocks
            cleanedText = cleanedText.replace(/```json/g, '').replace(/```/g, '').trim();
            
            // Try to fix truncated JSON by attempting to close incomplete structures
            if (!cleanedText.endsWith(']') && cleanedText.includes('[')) {
                logger.warn(`[AiQuestionService] Attempting to fix truncated JSON array`);
                
                // Find all complete question objects
                const completeQuestions = [];
                let currentPos = 0;
                
                // Look for complete question objects
                while (currentPos < cleanedText.length) {
                    const startIndex = cleanedText.indexOf('{', currentPos);
                    if (startIndex === -1) break;
                    
                    let braceCount = 0;
                    let endIndex = startIndex;
                    let inString = false;
                    let escapeNext = false;
                    
                    // Find the matching closing brace
                    for (let i = startIndex; i < cleanedText.length; i++) {
                        const char = cleanedText[i];
                        
                        if (escapeNext) {
                            escapeNext = false;
                            continue;
                        }
                        
                        if (char === '\\') {
                            escapeNext = true;
                            continue;
                        }
                        
                        if (char === '"') {
                            inString = !inString;
                            continue;
                        }
                        
                        if (!inString) {
                            if (char === '{') {
                                braceCount++;
                            } else if (char === '}') {
                                braceCount--;
                                if (braceCount === 0) {
                                    endIndex = i;
                                    break;
                                }
                            }
                        }
                    }
                    
                    // If we found a complete object
                    if (braceCount === 0 && endIndex > startIndex) {
                        const questionObj = cleanedText.substring(startIndex, endIndex + 1);
                        try {
                            const parsed = JSON.parse(questionObj);
                            completeQuestions.push(parsed);
                        } catch (e) {
                            // Skip invalid objects
                        }
                        currentPos = endIndex + 1;
                    } else {
                        break; // No more complete objects
                    }
                }
                
                if (completeQuestions.length > 0) {
                    cleanedText = JSON.stringify(completeQuestions);
                    logger.info(`[AiQuestionService] Recovered ${completeQuestions.length} complete questions from truncated response`);
                } else {
                    // Fallback: try to extract at least one complete question
                    const firstObjectMatch = cleanedText.match(/\{[^}]*"questionText"[^}]*"options"[^}]*"correctAnswer"[^}]*"explanation"[^}]*\}/);
                    if (firstObjectMatch) {
                        try {
                            const singleQuestion = JSON.parse(firstObjectMatch[0]);
                            cleanedText = JSON.stringify([singleQuestion]);
                            logger.info(`[AiQuestionService] Recovered 1 question using fallback method`);
                        } catch (e) {
                            logger.error(`[AiQuestionService] Fallback recovery also failed`);
                        }
                    }
                }
            }
            
            try {
                parsedData = JSON.parse(cleanedText);
                logger.info(`[AiQuestionService] Successfully recovered from JSON parsing error using cleanup`);
            } catch (finalError) {
                logger.error(`[AiQuestionService] Failed to parse JSON. Raw text: ${rawText.substring(0, 500)}...`);
                logger.error(`[AiQuestionService] Cleaned text: ${cleanedText.substring(0, 500)}...`);
                throw new Error("Failed to parse JSON from AI response");
            }
        }

        let questions: AIQuestion[] = [];

        // Handle diverse JSON return structures
        if (Array.isArray(parsedData)) {
            // Case 1: Direct array [q1, q2, q3...]
            questions = parsedData;
        } else if (parsedData.questions && Array.isArray(parsedData.questions)) {
            // Case 2: Wrapped in questions property {questions: [q1, q2, q3...]}
            questions = parsedData.questions;
        } else if (typeof parsedData === 'object' && parsedData !== null) {
            // Case 3: Object with numeric keys {"0": q1, "1": q2, "2": q3...}
            const keys = Object.keys(parsedData);
            const hasNumericKeys = keys.every(key => !isNaN(Number(key)));
            
            if (hasNumericKeys && keys.length > 0) {
                logger.info(`[AiQuestionService] Detected object with numeric keys, converting to array`);
                questions = keys
                    .map(key => Number(key))
                    .sort((a, b) => a - b)
                    .map(key => parsedData[String(key)]);
            } else {
                // Case 4: Try to find any array in the object values
                const firstArray = Object.values(parsedData).find(val => Array.isArray(val));
                if (firstArray) {
                    questions = firstArray as AIQuestion[];
                } else {
                    logger.error(`[AiQuestionService] Could not find question array. Parsed data keys: ${Object.keys(parsedData).join(', ')}`);
                    throw new Error("Could not extract question array from response structure");
                }
            }
        }

        if (questions.length === 0) throw new Error("AI returned 0 questions");

        logger.info(`[AiQuestionService] Parsed ${questions.length} questions from AI response`);

        // Validate and sanitize each question
        const validatedQuestions = questions
            .filter(q => q && typeof q === 'object') // Filter out invalid questions
            .map((q, index) => {
                // Create a mutable copy of the question
                const question = { ...q };
                
                // Ensure required fields exist
                if (!question.questionText) {
                    logger.warn(`[AiQuestionService] Question ${index + 1} missing questionText, skipping`);
                    return null;
                }
                
                // Ensure options is an array
                if (!Array.isArray(question.options)) {
                    logger.warn(`[AiQuestionService] Question ${index + 1} has invalid options (type: ${typeof question.options}), converting to array`);
                    // If it's a string, wrap it in an array; otherwise create empty array
                    question.options = typeof question.options === 'string' ? [question.options] : [];
                }

                // Ensure we have exactly 4 options
                if (question.options.length !== 4) {
                    logger.warn(`[AiQuestionService] Question ${index + 1} has ${question.options.length} options instead of 4`);
                    // Pad with empty strings if needed
                    while (question.options.length < 4) {
                        question.options.push(`Option ${question.options.length + 1}`);
                    }
                    question.options = question.options.slice(0, 4);
                }

                // Fix correctAnswer if it's a letter (A, B, C, D) instead of the actual answer
                if (question.correctAnswer && question.correctAnswer.length === 1 && /^[A-D]$/i.test(question.correctAnswer)) {
                    const letterIndex = question.correctAnswer.toUpperCase().charCodeAt(0) - 65; // A=0, B=1, C=2, D=3
                    if (letterIndex >= 0 && letterIndex < question.options.length) {
                        logger.warn(`[AiQuestionService] Question ${index + 1} has letter answer '${question.correctAnswer}', converting to actual option`);
                        question.correctAnswer = question.options[letterIndex];
                    }
                }

                // Ensure correctAnswer exists in options
                if (!question.options.includes(question.correctAnswer)) {
                    logger.warn(`[AiQuestionService] Question ${index + 1} correctAnswer '${question.correctAnswer}' not in options, using first option`);
                    question.correctAnswer = question.options[0];
                }

                // Ensure explanation exists
                if (!question.explanation) {
                    question.explanation = "No explanation provided.";
                }

                return question as AIQuestion;
            })
            .filter(q => q !== null) as AIQuestion[]; // Remove null entries

        // Check if we got enough questions
        if (validatedQuestions.length === 0) {
            throw new Error("No valid questions could be parsed from AI response");
        }

        if (expectedCount && validatedQuestions.length < expectedCount) {
            logger.warn(`[AiQuestionService] Only received ${validatedQuestions.length} valid questions, expected ${expectedCount}`);
        }

        return validatedQuestions;
    }
}