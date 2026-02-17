import aiOrchestrationService from './AIOrchestrationService';
import geminiService from './GeminiService';
import { GoogleAIFileManager, FileState } from "@google/generative-ai/server";
import * as googleTTS from 'google-tts-api';
import logger from '../utils/logger';
import { trackTokens, AI_FEATURES } from '../utils/tokenTracking';

// Initialize File Manager for audio uploads
const fileManager = new GoogleAIFileManager(process.env.GEMINI_API_KEY || "");

export class AiVoiceQuizService {
    constructor() {
        logger.info(`[AiVoiceQuizService] Initialized with AIOrchestrationService (automatic provider selection and fallback)`);
    }

    /**
     * 1. GENERATE QUESTION
     * Ask AI to create a structured multiple choice question.
     * Uses AIOrchestrationService with automatic provider selection and fallback.
     */
    async generateQuestion(
        topic: string, 
        difficulty: string, 
        userId?: string, 
        userType?: 'STUDENT' | 'FACULTY'
    ): Promise<{ question: string; answer: string; options: string[]; spokenScript: string; tokens: number }> {
        const prompt = `Create a ${difficulty} difficulty multiple choice question about "${topic}" for college students.

Requirements:
- 1 UNIQUE question testing understanding (DO NOT repeat previous questions)
- 4 DISTINCT options (A-D) with plausible distractors (NO DUPLICATES)
- Each option must be DIFFERENT from the others
- Mark the correct answer
- Keep question and options concise (under 100 chars each)
- Ensure variety in question types (definition, application, analysis, etc.)

CRITICAL: Return ONLY valid JSON. No markdown, no extra text.

{
    "question": "question text here",
    "options": ["option A", "option B", "option C", "option D"],
    "correctAnswer": "exact text of correct option",
    "correctIndex": 0,
    "spokenScript": "Here's your question: [question]. A. [option A], B. [option B], C. [option C], D. [option D]"
}

IMPORTANT: Make sure all 4 options are UNIQUE and DIFFERENT from each other.

Generate now:`;

        try {
            logger.info(`[AiVoiceQuizService] Generating question for topic: ${topic}, difficulty: ${difficulty}`);
            // Use AIOrchestrationService for automatic provider selection
            const response = await aiOrchestrationService.getAIResponse(prompt, 2048);
            
            // Track token usage if user information is provided
            if (userId && userType && response.tokensUsed) {
                await trackTokens(userId, userType, AI_FEATURES.VOICE_QUIZ, response.tokensUsed);
            }
            
            // Parse JSON with error recovery
            const json = this.parseJSON(response.content);
            
            // Validate required fields
            if (!json.question || !json.options || !Array.isArray(json.options) || json.options.length !== 4) {
                throw new Error('Invalid question structure from AI');
            }

            // Validate that all options are unique (no duplicates)
            const uniqueOptions = new Set(json.options.map((opt: string) => opt.toLowerCase().trim()));
            if (uniqueOptions.size !== 4) {
                logger.warn(`[AiVoiceQuizService] Duplicate options detected, regenerating...`);
                // Retry once if duplicates found
                return this.generateQuestion(topic, difficulty, userId, userType);
            }

            logger.info(`[AiVoiceQuizService] Question generated successfully`);

            return {
                question: json.question,
                answer: json.correctAnswer,
                options: json.options,
                spokenScript: json.spokenScript || `Here's your question: ${json.question}. Your options are: A. ${json.options[0]}, B. ${json.options[1]}, C. ${json.options[2]}, D. ${json.options[3]}.`,
                tokens: response.tokensUsed || 0
            };
        } catch (error: any) {
            logger.error(`[AiVoiceQuizService] Question generation failed: ${error.message}`);
            throw new Error("Failed to generate question. All AI services are currently unavailable.");
        }
    }

    /**
     * Parse JSON with error recovery
     * Handles markdown code blocks and malformed JSON
     */
    private parseJSON(response: string): any {
        try {
            // Log the raw response for debugging
            logger.info(`[AiVoiceQuizService] Raw AI response length: ${response.length}`);
            logger.info(`[AiVoiceQuizService] Raw AI response preview: ${response.substring(0, 500)}`);
            
            // Remove markdown code blocks
            let cleaned = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            
            // Try to find JSON object
            const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                try {
                    return JSON.parse(jsonMatch[0]);
                } catch (parseError) {
                    // Try to repair common JSON issues
                    logger.info('[AiVoiceQuizService] Initial parse failed, attempting repair...');
                    logger.info(`[AiVoiceQuizService] Failed JSON: ${jsonMatch[0].substring(0, 500)}`);
                    const repaired = this.repairJSON(jsonMatch[0]);
                    logger.info(`[AiVoiceQuizService] Repaired JSON preview: ${repaired.substring(0, 200)}...`);
                    return JSON.parse(repaired);
                }
            }
            
            // If no match found, try parsing the whole response
            return JSON.parse(cleaned);
        } catch (error) {
            logger.error('[AiVoiceQuizService] JSON parse error');
            logger.error(`[AiVoiceQuizService] Full response: ${response}`);
            throw new Error(`Failed to parse AI response as JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Repair common JSON formatting issues
     * Enhanced to handle truncated responses better
     */
    private repairJSON(jsonString: string): string {
        let repaired = jsonString;

        // First, try to fix unterminated strings by finding the last complete quote pair
        const quoteCount = (repaired.match(/(?<!\\)"/g) || []).length;
        if (quoteCount % 2 !== 0) {
            logger.warn(`[AiVoiceQuizService] Detected unterminated string (${quoteCount} quotes) - attempting aggressive repair`);
            
            // Find the position of the unterminated string
            let inString = false;
            let escaped = false;
            let lastCompleteStringEnd = 0;
            
            for (let i = 0; i < repaired.length; i++) {
                const char = repaired[i];
                
                if (escaped) {
                    escaped = false;
                    continue;
                }
                
                if (char === '\\') {
                    escaped = true;
                    continue;
                }
                
                if (char === '"') {
                    if (inString) {
                        // Closing a string
                        lastCompleteStringEnd = i;
                        inString = false;
                    } else {
                        // Opening a string
                        inString = true;
                    }
                }
            }
            
            // If we're still in a string at the end, truncate to last complete string
            if (inString && lastCompleteStringEnd > 0) {
                logger.info(`[AiVoiceQuizService] Truncating at position ${lastCompleteStringEnd}`);
                repaired = repaired.substring(0, lastCompleteStringEnd + 1);
                
                // Now close any open structures
                const openBraces = (repaired.match(/\{/g) || []).length;
                const closeBraces = (repaired.match(/\}/g) || []).length;
                const openBrackets = (repaired.match(/\[/g) || []).length;
                const closeBrackets = (repaired.match(/\]/g) || []).length;
                
                // Add missing closing brackets
                for (let i = 0; i < (openBrackets - closeBrackets); i++) {
                    repaired += ']';
                }
                
                // Add missing closing braces
                for (let i = 0; i < (openBraces - closeBraces); i++) {
                    repaired += '}';
                }
                
                logger.info(`[AiVoiceQuizService] Repaired JSON: ${repaired.substring(0, 200)}...`);
            }
        }

        // Remove any trailing incomplete text after the last complete structure
        const lastCloseBrace = repaired.lastIndexOf('}');
        const lastCloseBracket = repaired.lastIndexOf(']');
        const lastClose = Math.max(lastCloseBrace, lastCloseBracket);
        
        if (lastClose > 0) {
            const afterLast = repaired.substring(lastClose + 1).trim();
            if (afterLast && !afterLast.match(/^[}\]]*$/)) {
                repaired = repaired.substring(0, lastClose + 1);
            }
        }

        // Fix unescaped newlines in strings
        repaired = repaired.replace(/"([^"\\]*(?:\\.[^"\\]*)*)"/g, (fullMatch, content) => {
            const fixed = content
                .replace(/(?<!\\)\n/g, '\\n')
                .replace(/(?<!\\)\r/g, '\\r')
                .replace(/(?<!\\)\t/g, '\\t');
            return `"${fixed}"`;
        });

        // Remove trailing commas before closing brackets
        repaired = repaired.replace(/,\s*([}\]])/g, '$1');

        // Now close any unclosed structures
        const openBraces = (repaired.match(/\{/g) || []).length;
        const closeBraces = (repaired.match(/\}/g) || []).length;
        const openBrackets = (repaired.match(/\[/g) || []).length;
        const closeBrackets = (repaired.match(/\]/g) || []).length;
        
        // Close unclosed structures
        for (let i = 0; i < (openBrackets - closeBrackets); i++) {
            repaired += ']';
        }
        for (let i = 0; i < (openBraces - closeBraces); i++) {
            repaired += '}';
        }

        return repaired;
    }

    /**
     * 2. PROCESS STUDENT ANSWER (Multimodal)
     * Gemini listens to the audio file directly and grades it.
     * Uses Gemini SDK directly for audio processing (not shared service).
     */
    async processAudioAnswer(audioPath: string, question: string, correctAnswer: string): Promise<{ transcribedText: string; isCorrect: boolean; tokens: number }> {
        
        // A. Upload Audio to Google's Temp Storage
        logger.info(`[AiVoiceQuizService] Uploading audio file: ${audioPath}`);
        
        try {
            const uploadResponse = await fileManager.uploadFile(audioPath, {
                mimeType: "audio/webm", // Changed from audio/mp3 to match frontend
                displayName: "Student Answer",
            });

            // B. Wait for file to be active (usually instant for small audio)
            let file = await fileManager.getFile(uploadResponse.file.name);
            let attempts = 0;
            const maxAttempts = 30; // 30 seconds max wait
            
            while (file.state === FileState.PROCESSING && attempts < maxAttempts) {
                await new Promise((resolve) => setTimeout(resolve, 1000));
                file = await fileManager.getFile(uploadResponse.file.name);
                attempts++;
            }

            if (file.state === FileState.FAILED) {
                throw new Error("Audio file processing failed");
            }

            if (file.state === FileState.PROCESSING) {
                throw new Error("Audio file processing timeout");
            }

            logger.info(`[AiVoiceQuizService] Audio file ready: ${uploadResponse.file.uri}`);

            // C. Process with Gemini using SDK (supports audio)
            const { GoogleGenerativeAI } = require('@google/generative-ai');
            const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
            
            // Use gemini-2.5-flash which supports audio and exists in v1beta API
            const model = genAI.getGenerativeModel({ 
                model: "gemini-2.5-flash",
                generationConfig: {
                    temperature: 0.1, // Very low temperature for accurate transcription
                    topP: 0.8,
                    topK: 10,
                }
            });

            const textPrompt = `You are processing a student's voice answer for a multiple choice quiz.

Question: "${question}"
Correct Answer: "${correctAnswer}"

CRITICAL INSTRUCTIONS FOR ANSWER RECOGNITION:

1. FUZZY MATCHING - Accept multiple answer formats:
   - Letter only: "A", "B", "C", "D"
   - With prefix: "Option A", "The answer is B", "I choose C", "It's D"
   - Full text: If student says the exact text of an option, match it to that option
   - Partial match: Use fuzzy string matching (Levenshtein distance) if student says part of an option

2. PRIORITIZATION RULES:
   - If student says a LETTER (A/B/C/D), use that letter as the answer
   - If NO letter is spoken, try to match their words to the option text using fuzzy matching
   - Accept answers like "Egypt" if it matches the correct option text closely

3. TRANSCRIPTION:
   - Transcribe exactly what the student said
   - Extract the letter or matched option

4. GRADING:
   - Compare the extracted answer with the correct answer
   - Return isCorrect: true if they match (either by letter OR by content)
   - Return isCorrect: false if they don't match or no answer detected

EXAMPLES:
- Student says "A" → transcribedText: "A", isCorrect: (A == correctAnswer)
- Student says "Option B" → transcribedText: "Option B", isCorrect: (B == correctAnswer)
- Student says "The answer is C" → transcribedText: "The answer is C", isCorrect: (C == correctAnswer)
- Student says "Egypt" (and Egypt is option A) → transcribedText: "Egypt", isCorrect: (A == correctAnswer)
- Student says "I think it's photosynthesis" → Match to option containing "photosynthesis"
- Student says "[silence]" → transcribedText: "[No answer detected]", isCorrect: false

IMPORTANT: 
- Be FLEXIBLE with answer formats
- Accept letter-based answers (A, B, C, D)
- Accept content-based answers (matching option text)
- Use fuzzy matching for partial matches
- Prioritize letter if both letter and content are present

Return ONLY valid JSON:
{
    "transcribedText": "what the student said",
    "isCorrect": true or false,
    "matchedOption": "A or B or C or D or null"
}

Process now:`;

            const result = await model.generateContent([
                {
                    fileData: {
                        mimeType: uploadResponse.file.mimeType,
                        fileUri: uploadResponse.file.uri
                    }
                },
                { text: textPrompt }
            ]);

            const response = await result.response;
            const text = response.text();

            // Parse JSON with error recovery
            const json = this.parseJSON(text);

            logger.info(`[AiVoiceQuizService] Audio processed. Question: "${question}", Correct: "${correctAnswer}", Transcribed: "${json.transcribedText}", IsCorrect: ${json.isCorrect}`);

            // Cleanup: Delete file from Google Cloud (save storage)
            await fileManager.deleteFile(uploadResponse.file.name);

            return {
                transcribedText: json.transcribedText || '[No answer detected]',
                isCorrect: json.isCorrect === true,
                tokens: 0 // Token counting not available
            };
        } catch (error: any) {
            logger.error(`[AiVoiceQuizService] Audio processing failed: ${error.message}`, {
                error: error.message,
                stack: error.stack,
                audioPath,
                question,
                correctAnswer
            });
            
            // Cleanup on error
            try {
                // Try to delete the file if it was uploaded
                if (error.uploadResponse?.file?.name) {
                    await fileManager.deleteFile(error.uploadResponse.file.name);
                }
            } catch (cleanupError) {
                logger.warn(`[AiVoiceQuizService] Failed to cleanup file: ${cleanupError}`);
            }
            
            throw new Error(`Failed to process audio answer: ${error.message}`);
        }
    }

    /**
     * 3. TEXT TO SPEECH (Helper)
     * Using google-tts-api for generating the "Teacher" voice audio.
     * Handles long text by splitting into chunks.
     */
    async textToSpeech(text: string): Promise<string> {
        try {
            // google-tts-api has a 200 character limit
            // If text is too long, truncate or use first URL only
            if (text.length > 200) {
                logger.warn(`[AiVoiceQuizService] Text too long (${text.length} chars), truncating to 200 chars`);
                text = text.substring(0, 197) + '...';
            }
            
            // Generate a URL for the audio (External link)
            const url = googleTTS.getAudioUrl(text, {
                lang: 'en',
                slow: false,
                host: 'https://translate.google.com',
            });
            
            logger.info(`Generated TTS URL for text length: ${text.length}`);
            return url;
        } catch (error: any) {
            logger.error(`TTS generation failed: ${error.message}`);
            // Return a fallback - we'll use browser's speech synthesis on frontend
            return `tts-fallback:${text}`;
        }
    }
}
