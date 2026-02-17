import aiOrchestrationService from './AIOrchestrationService';
import geminiService from './GeminiService';
import { MindMapNode, Flashcard, QuizQuestion, ChatMessage } from '../types/aiDoubt.types';
import logger from '../utils/logger';
import { trackTokens, AI_FEATURES } from '../utils/tokenTracking';

export class AiDoubtService {
    /**
     * Generate content from uploaded file using Gemini File API
     * @param fileUri - URI of the uploaded file from Gemini File API
     * @param fileMimeType - MIME type of the file
     * @param contentType - Type of content to generate
     * @param userId - User ID for token tracking (optional)
     * @param userType - User type for token tracking (optional)
     * @returns Generated content
     */
    async generateFromFile(
        fileUri: string, 
        fileMimeType: string, 
        contentType: 'mindmap' | 'audio' | 'video' | 'flashcards' | 'quiz',
        userId?: string,
        userType?: 'STUDENT' | 'FACULTY'
    ): Promise<any> {
        logger.info(`[AI Doubt] Generating ${contentType} from file: ${fileUri}`);

        const prompts = {
            mindmap: `Analyze this document thoroughly and create a comprehensive, well-structured mind map in JSON format.

REQUIREMENTS:
- Create 2-3 hierarchical levels with 8-12 nodes total
- Focus on the main concepts, key topics, and their relationships from the ACTUAL DOCUMENT CONTENT
- Use clear, concise labels for each node based on what's in the document
- Organize information logically from general to specific
- DO NOT use generic labels like "Document Analysis" or "Opening Statement"
- Extract REAL concepts and topics from the document

CRITICAL: Return ONLY the JSON object below, with NO extra text, NO markdown, NO explanations.

JSON FORMAT:
{"id":"root","label":"[Main Topic from Document]","children":[{"id":"1","label":"[First Key Concept from Document]","children":[{"id":"1.1","label":"[Specific Detail from Document]"}]},{"id":"2","label":"[Second Key Concept from Document]","children":[{"id":"2.1","label":"[Specific Detail from Document]"}]}]}

Generate the mind map JSON now (ONLY JSON, nothing else):`,
            
            audio: `Create a concise, engaging audio narration script of this document that will take approximately 1 minute to read aloud (about 150-200 words).

REQUIREMENTS:
- Create a brief, focused explanation covering the main concepts
- Divide the content into 2-3 clear sections or topics
- Use natural, conversational language that flows smoothly when spoken aloud
- Make it informative, educational, and easy to understand when spoken
- Do NOT mention "this document" or "the document says"
- Present the information directly as facts and explanations
- Include key examples and context where helpful
- CRITICAL: Use ONLY plain text - NO markdown, NO asterisks, NO special characters, NO formatting
- Write as if speaking naturally to someone in a brief lecture - just words and punctuation (periods, commas only)
- Aim for 150-200 words to ensure 1 minute of speaking time

Generate the concise audio narration script now (plain text only, 150-200 words):`,
            
            video: `Create 3 engaging video scene descriptions based on the content of this document.

REQUIREMENTS:
- Create EXACTLY 3 scenes covering the document's key points
- Each scene should be visual, educational, and concise (2-3 sentences each)
- Format: "Scene 1: [Title]. [Description of what viewers will see and learn]"
- Make scenes flow logically: Introduction → Main Concepts → Conclusion
- Focus on key concepts that can be visualized and explained
- Do NOT mention "the document" - present information directly
- CRITICAL: Use ONLY plain text - NO markdown, NO asterisks, NO special characters, NO formatting
- Write naturally as if describing scenes to someone - just words and basic punctuation
- Number each scene clearly (Scene 1:, Scene 2:, Scene 3:)

Generate the 3 video scenes now (plain text only):`,
            
            flashcards: `You are creating educational flashcards. Based on this document, create 5 flashcards.

INSTRUCTIONS:
1. Read the document carefully
2. Identify 5 key concepts
3. For each concept, create a flashcard with:
   - A clear, concise question
   - A brief, simple answer (1-2 sentences maximum)

IMPORTANT: Keep answers SHORT and SIMPLE - no long explanations needed.

OUTPUT FORMAT: Return ONLY a JSON array. No explanations, no markdown, just the JSON array.

REQUIRED JSON STRUCTURE:
[
  {
    "id": "1",
    "question": "Your question here?",
    "answer": "Brief answer in 1-2 sentences."
  },
  {
    "id": "2",
    "question": "Another question?",
    "answer": "Another brief answer in 1-2 sentences."
  }
]

EXAMPLE OUTPUT:
[{"id":"1","question":"What is photosynthesis?","answer":"Photosynthesis is the process by which plants convert light energy into chemical energy, producing glucose and oxygen."},{"id":"2","question":"Where does photosynthesis occur?","answer":"It occurs in chloroplasts, primarily in the leaves of plants."}]

Now generate 5 flashcards as a JSON array with SHORT, SIMPLE answers:`,
            
            quiz: `Create 10 well-designed multiple choice quiz questions based on the key concepts in this document.

CRITICAL REQUIREMENTS:
- Create EXACTLY 10 questions covering different aspects of the ACTUAL DOCUMENT CONTENT
- Questions should test understanding of REAL concepts from the document, not generic knowledge
- Each question MUST have EXACTLY 4 options based on document content
- Only ONE correct answer per question (index 0, 1, 2, or 3)
- Provide a clear explanation for the correct answer using information from the document
- Use direct questions about concepts - NEVER ask "What does the document say..."
- Make wrong answers plausible but clearly incorrect based on the document
- Questions should be specific and based on actual document content, not dummy/generic content
- Cover a range of difficulty levels (easy, medium, hard)
- Vary the position of correct answers (not always index 0)

CRITICAL: Return ONLY the JSON array below, with NO extra text, NO markdown, NO explanations.

JSON FORMAT:
[{"id":"1","question":"[Real question about document concept]","options":["[Real correct answer from document]","[Plausible wrong answer]","[Another wrong answer]","[Third wrong answer]"],"correctAnswer":0,"explanation":"[Real explanation using document content]"},{"id":"2","question":"[Another real question]","options":["[Wrong option]","[Real correct answer]","[Wrong option]","[Wrong option]"],"correctAnswer":1,"explanation":"[Real explanation]"}]

Example of GOOD quiz question:
{"id":"1","question":"What is the primary function of mitochondria?","options":["To produce ATP through cellular respiration","To synthesize proteins","To store genetic information","To digest cellular waste"],"correctAnswer":0,"explanation":"Mitochondria are known as the powerhouse of the cell because they produce ATP through cellular respiration, providing energy for cellular processes."}

Generate 10 quiz questions JSON now (ONLY JSON array with 10 questions, nothing else):`
        };

        try {
            const response = await geminiService.processDocumentWithFileSearch(
                fileUri,
                fileMimeType,
                prompts[contentType],
                contentType === 'audio' ? 2048 : contentType === 'video' ? 2048 : contentType === 'quiz' ? 4096 : 2048
            );

            // Track token usage if user information is provided
            if (userId && userType && response.tokensUsed) {
                await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, response.tokensUsed);
            }

            const content = response.content;

            // Parse JSON responses for structured content
            if (contentType === 'mindmap' || contentType === 'flashcards' || contentType === 'quiz') {
                const parsed = this.parseJSON(content, this.getFallbackForType(contentType, ''));
                
                // Additional validation for flashcards
                if (contentType === 'flashcards' && Array.isArray(parsed)) {
                    logger.info('[AI Doubt] File-based flashcards parsed', { 
                        count: parsed.length,
                        firstCard: parsed[0] ? { 
                            hasQuestion: !!parsed[0].question, 
                            hasAnswer: !!parsed[0].answer,
                            answerLength: parsed[0].answer?.length || 0
                        } : 'no cards'
                    });
                    
                    return parsed.map((card: any, index: number) => {
                        if (!card.answer || card.answer.trim() === '') {
                            logger.warn(`[AI Doubt] File-based flashcard ${index + 1} missing answer`, {
                                question: card.question,
                                answer: card.answer,
                                cardKeys: Object.keys(card)
                            });
                            return {
                                id: card.id || `${index + 1}`,
                                question: card.question || 'Question not available',
                                answer: 'Answer not generated properly. Please regenerate the content.'
                            };
                        }
                        return {
                            id: card.id || `${index + 1}`,
                            question: card.question || 'Question not available',
                            answer: card.answer
                        };
                    });
                }
                
                return parsed;
            }

            // Clean markdown from audio/video content
            if (contentType === 'audio' || contentType === 'video') {
                return this.cleanMarkdownForSpeech(content.trim());
            }

            return content.trim();
        } catch (error) {
            logger.error(`[AI Doubt] File-based ${contentType} generation failed`, { error });
            throw error;
        }
    }

    private countNodes(node: MindMapNode): number {
        let count = 1;
        if (node.children) {
            node.children.forEach(child => {
                count += this.countNodes(child);
            });
        }
        return count;
    }

    async generateMindMap(text: string, userId?: string, userType?: 'STUDENT' | 'FACULTY'): Promise<MindMapNode> {
        logger.info('[AI Doubt] Generating Mind Map with retry mechanism');
        
        return this.generateWithRetry(
            async () => {
                const prompt = `You are a mind map generator. Your ONLY job is to output valid JSON. Nothing else.

CONTENT TO CREATE MIND MAP FROM:
${text.substring(0, 2000)}

TASK: Create a hierarchical mind map based on this content.

REQUIREMENTS:
- id: unique identifier (root, 1, 1.1, 2, 2.1, etc.)
- label: concept name from the content (NOT generic like "Document Analysis")
- children: array of child nodes (optional)

STRUCTURE: 2-3 levels deep, 8-12 nodes total

CRITICAL - YOU MUST OUTPUT ONLY VALID JSON:
- Start with { character
- End with } character
- No text before the {
- No text after the }
- No markdown code blocks
- No explanations
- No line breaks inside string values
- Use only straight quotes "
- Properly escape all special characters

VALID JSON EXAMPLE:
{"id":"root","label":"Photosynthesis","children":[{"id":"1","label":"Light Reactions","children":[{"id":"1.1","label":"Chlorophyll Absorption"},{"id":"1.2","label":"ATP Production"}]},{"id":"2","label":"Calvin Cycle","children":[{"id":"2.1","label":"Carbon Fixation"},{"id":"2.2","label":"Glucose Formation"}]}]}

NOW OUTPUT ONLY THE JSON OBJECT FOR THE MIND MAP:`;

                try {
                    const response = await aiOrchestrationService.getAIResponse(prompt, 2048);

                    // Track token usage if user information is provided
                    if (userId && userType && response.tokensUsed) {
                        await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, response.tokensUsed);
                    }

                    logger.info('[AI Doubt] Mind map raw response', {
                        length: response.content.length,
                        preview: response.content.substring(0, 200)
                    });
                    return this.parseJSON(response.content, this.generateFallbackMindMap(text));
                } catch (error) {
                    logger.error('[AI Doubt] AI generation failed for mind map, using fallback');
                    return this.generateFallbackMindMap(text);
                }
            },
            (result) => this.validateMindMap(result),
            'Mind Map',
            5  // Increased from 3 to 5 retries for Mind Map
        );
    }

    /**
     * Validate and retry content generation with proper fallback
     */
    private async generateWithRetry<T>(
        generateFn: () => Promise<T>,
        validateFn: (result: T) => boolean,
        contentType: string,
        maxRetries: number = 3
    ): Promise<T> {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
                logger.info(`[AI Doubt] Generating ${contentType} (attempt ${attempt}/${maxRetries})`);
                const result = await generateFn();
                
                if (validateFn(result)) {
                    logger.info(`[AI Doubt] ${contentType} generated successfully on attempt ${attempt}`);
                    return result;
                } else {
                    logger.warn(`[AI Doubt] ${contentType} validation failed on attempt ${attempt}`);
                    if (attempt === maxRetries) {
                        throw new Error(`${contentType} validation failed after ${maxRetries} attempts`);
                    }
                    // Wait before retry
                    await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
                }
            } catch (error) {
                logger.error(`[AI Doubt] ${contentType} generation error on attempt ${attempt}`, { error });
                if (attempt === maxRetries) {
                    throw error;
                }
                // Wait before retry
                await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
            }
        }
        throw new Error(`${contentType} generation failed after ${maxRetries} attempts`);
    }

    /**
     * Validation functions for each content type
     */
    private validateMindMap(mindMap: MindMapNode): boolean {
        if (!mindMap || !mindMap.id || !mindMap.label) {
            logger.warn('[AI Doubt] Mind map validation failed: missing required fields');
            return false;
        }
        
        const nodeCount = this.countNodes(mindMap);
        if (nodeCount < 5) {
            logger.warn(`[AI Doubt] Mind map validation failed: only ${nodeCount} nodes (minimum 5 required)`);
            return false;
        }
        
        // Check for generic fallback labels (expanded list)
        const genericLabels = [
            'Document Analysis', 'Opening Statement', 'Introduction', 'Key Topics', 
            'Main Content', 'Main Topic', 'Overview', 'Summary', 'Analysis',
            'Concept 1', 'Concept 2', 'Concept 3', 'Detail 1', 'Detail 2'
        ];
        
        const labelLower = mindMap.label.toLowerCase();
        const hasGenericLabel = genericLabels.some(generic => 
            labelLower === generic.toLowerCase() || 
            labelLower.includes('document') || 
            labelLower.includes('analysis')
        );
        
        if (hasGenericLabel) {
            logger.warn(`[AI Doubt] Mind map validation failed: generic label "${mindMap.label}"`);
            return false;
        }
        
        // Check children for generic labels too
        if (mindMap.children) {
            for (const child of mindMap.children) {
                const childLabelLower = child.label.toLowerCase();
                if (genericLabels.some(generic => childLabelLower === generic.toLowerCase())) {
                    logger.warn(`[AI Doubt] Mind map validation failed: child has generic label "${child.label}"`);
                    return false;
                }
            }
        }
        
        logger.info(`[AI Doubt] Mind map validated: ${nodeCount} nodes, label: "${mindMap.label}"`);
        return true;
    }

    private validateFlashcards(flashcards: Flashcard[]): boolean {
        if (!Array.isArray(flashcards) || flashcards.length < 5) {
            logger.warn(`[AI Doubt] Flashcards validation failed: only ${flashcards?.length || 0} cards (minimum 5 required)`);
            return false;
        }
        
        // Check each flashcard has both question and answer
        for (let i = 0; i < flashcards.length; i++) {
            const card = flashcards[i];
            if (!card.question || !card.answer || card.answer.trim() === '' || card.answer === 'Answer not available') {
                logger.warn(`[AI Doubt] Flashcard ${i + 1} validation failed: missing or invalid answer`);
                return false;
            }
            
            // Check answer is meaningful but not too long (10-100 characters for brief answers)
            if (card.answer.length < 10) {
                logger.warn(`[AI Doubt] Flashcard ${i + 1} validation failed: answer too short (${card.answer.length} chars)`);
                return false;
            }
        }
        
        logger.info(`[AI Doubt] Flashcards validated: ${flashcards.length} cards with brief answers`);
        return true;
    }

    private validateQuiz(quiz: QuizQuestion[]): boolean {
        if (!Array.isArray(quiz) || quiz.length < 5) {
            logger.warn(`[AI Doubt] Quiz validation failed: only ${quiz?.length || 0} questions (minimum 5 required)`);
            return false;
        }
        
        // Check each question has proper structure
        for (let i = 0; i < quiz.length; i++) {
            const q = quiz[i];
            
            if (!q.question || !q.options || !Array.isArray(q.options)) {
                logger.warn(`[AI Doubt] Question ${i + 1} validation failed: missing question or options`);
                return false;
            }
            
            if (q.options.length !== 4) {
                logger.warn(`[AI Doubt] Question ${i + 1} validation failed: ${q.options.length} options (need 4)`);
                return false;
            }
            
            // Check for dummy options
            const dummyOptions = ['Option A', 'Option B', 'Option C', 'Option D'];
            const hasDummyOptions = q.options.some(opt => dummyOptions.includes(opt));
            if (hasDummyOptions) {
                logger.warn(`[AI Doubt] Question ${i + 1} validation failed: contains dummy options`);
                return false;
            }
            
            // Check correctAnswer is valid
            if (typeof q.correctAnswer !== 'number' || q.correctAnswer < 0 || q.correctAnswer > 3) {
                logger.warn(`[AI Doubt] Question ${i + 1} validation failed: invalid correctAnswer`);
                return false;
            }
        }
        
        logger.info(`[AI Doubt] Quiz validated: ${quiz.length} questions with proper options`);
        return true;
    }

    private validateVideoOverview(text: string): boolean {
        if (!text || text.trim().length < 50) {
            logger.warn(`[AI Doubt] Video overview validation failed: too short (${text?.length || 0} chars)`);
            return false;
        }
        
        // Check for at least 3 scenes (reduced from 5)
        const sceneCount = (text.match(/Scene\s+\d+:/gi) || []).length;
        if (sceneCount < 3) {
            logger.warn(`[AI Doubt] Video overview validation failed: only ${sceneCount} scenes (minimum 3 required)`);
            return false;
        }
        
        logger.info(`[AI Doubt] Video overview validated: ${sceneCount} scenes`);
        return true;
    }

    private validateAudioOverview(text: string): boolean {
        if (!text || text.trim().length < 100) {
            logger.warn(`[AI Doubt] Audio overview validation failed: too short (${text?.length || 0} chars, minimum 100)`);
            return false;
        }
        
        // Check word count (should be 150-200 words for 1 minute, but accept 50+ for short topics)
        const wordCount = text.split(/\s+/).length;
        if (wordCount < 50) {
            logger.warn(`[AI Doubt] Audio overview validation failed: only ${wordCount} words (minimum 50)`);
            return false;
        }
        
        logger.info(`[AI Doubt] Audio overview validated: ${wordCount} words, ${text.length} chars`);
        return true;
    }

    async generateAudioOverview(text: string, userId?: string, userType?: 'STUDENT' | 'FACULTY'): Promise<string> {
        logger.info('[AI Doubt] Generating Audio Overview with retry mechanism');
        
        return this.generateWithRetry(
            async () => {
                const prompt = `Create a concise, engaging audio narration script based on the following content that will take approximately 1 minute to read aloud (about 150-200 words).

CONTENT:
${text.substring(0, 2000)}

REQUIREMENTS:
- Create a brief, focused explanation covering the main concepts
- Divide the content into 2-3 clear sections or topics
- Use natural, conversational language that flows smoothly when spoken aloud
- Make it informative, educational, and easy to understand when spoken
- Do NOT mention "this content" or "the text says"
- Present the information directly as facts and explanations
- Include key examples and context where helpful
- CRITICAL: Use ONLY plain text - NO markdown, NO asterisks, NO special characters, NO formatting
- Write as if speaking naturally to someone in a brief lecture - just words and punctuation (periods, commas only)
- Aim for 150-200 words to ensure 1 minute of speaking time
- IMPORTANT: Be concise and focused - cover only the most important points

Generate the concise audio narration script now (plain text only, 150-200 words):`;

                try {
                    let response = await aiOrchestrationService.getAIResponse(prompt, 3072);

                    // Track token usage if user information is provided
                    if (userId && userType && response.tokensUsed) {
                        await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, response.tokensUsed);
                    }

                    // Clean up any markdown formatting that might slip through
                    let result = this.cleanMarkdownForSpeech(response.content);
                    logger.info('[AI Doubt] Audio Overview generated', {
                        length: result.length,
                        wordCount: result.split(/\s+/).length
                    });
                    return result.trim();
                } catch (error) {
                    logger.error('[AI Doubt] AI generation failed for audio overview');
                    throw new Error('Failed to generate audio overview. All AI services are currently unavailable.');
                }
            },
            (result) => this.validateAudioOverview(result),
            'Audio Overview',
            3
        );
    }

    async generateVideoOverview(text: string, userId?: string, userType?: 'STUDENT' | 'FACULTY'): Promise<string> {
        logger.info('[AI Doubt] Generating Video Overview');
        
        return this.generateWithRetry(
            async () => {
                const prompt = `Create 3 engaging video scene descriptions based on the following content.

CONTENT:
${text.substring(0, 2000)}

REQUIREMENTS:
- Create EXACTLY 3 scenes covering the content's key points
- Each scene should be visual, educational, and concise (2-3 sentences each)
- Format: "Scene 1: [Title]. [Description of what viewers will see and learn]"
- Make scenes flow logically: Introduction → Main Concepts → Conclusion
- Focus on key concepts that can be visualized and explained
- Do NOT mention "the content" - present information directly
- CRITICAL: Use ONLY plain text - NO markdown, NO asterisks, NO special characters, NO formatting
- Write naturally as if describing scenes to someone - just words and basic punctuation
- Number each scene clearly (Scene 1:, Scene 2:, Scene 3:)

Generate the 3 video scenes now (plain text only):`;

                try {
                    let response = await aiOrchestrationService.getAIResponse(prompt, 2048);

                    // Track token usage if user information is provided
                    if (userId && userType && response.tokensUsed) {
                        await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, response.tokensUsed);
                    }

                    // Clean up any markdown formatting that might slip through
                    let result = this.cleanMarkdownForSpeech(response.content);
                    logger.info('[AI Doubt] Video Overview generated');
                    return result.trim();
                } catch (error) {
                    logger.error('[AI Doubt] AI generation failed for video overview');
                    throw new Error('Failed to generate video overview. All AI services are currently unavailable.');
                }
            },
            (result) => this.validateVideoOverview(result),
            'Video Overview',
            3
        );
    }

    async generateFlashcards(text: string, userId?: string, userType?: 'STUDENT' | 'FACULTY'): Promise<Flashcard[]> {
        logger.info('[AI Doubt] Generating Flashcards');
        
        return this.generateWithRetry(
            async () => {
                const prompt = `You are a flashcard generator. Your ONLY job is to output valid JSON. Nothing else.

CONTENT TO CREATE FLASHCARDS FROM:
${text.substring(0, 1500)}

TASK: Create exactly 5 educational flashcards based on this content.

REQUIREMENTS FOR EACH FLASHCARD:
- id: card number as string ("1" to "5")
- question: a clear question about a key concept
- answer: a brief answer (1-2 sentences maximum)

CRITICAL - YOU MUST OUTPUT ONLY VALID JSON:
- Start with [ character
- End with ] character
- No text before the [
- No text after the ]
- No markdown code blocks
- No explanations
- No line breaks inside string values
- Use only straight quotes "
- Properly escape all special characters
- Keep answers SHORT and SIMPLE

VALID JSON EXAMPLE:
[{"id":"1","question":"What is photosynthesis?","answer":"Photosynthesis is the process by which plants convert light energy into chemical energy, producing glucose and oxygen."},{"id":"2","question":"Where does it occur?","answer":"It occurs in chloroplasts, primarily in the leaves of plants."}]

NOW OUTPUT ONLY THE JSON ARRAY WITH 5 FLASHCARDS:`;

                try {
                    const response = await aiOrchestrationService.getAIResponse(prompt, 2048);
                    console.log('=== FLASHCARDS RAW RESPONSE ===');
                    console.log(response.content);
                    console.log('=== END RAW RESPONSE ===');

                    // Track token usage if user information is provided
                    if (userId && userType && response.tokensUsed) {
                        await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, response.tokensUsed);
                    }
                    
                    const result = this.parseJSON(response.content, this.generateFallbackFlashcards(text));
                    
                    console.log('=== FLASHCARDS PARSED RESULT ===');
                    console.log(JSON.stringify(result, null, 2));
                    console.log('=== END PARSED RESULT ===');
                    
                    return result.map((card: any, index: number) => ({
                        id: card.id || `${index + 1}`,
                        question: card.question || 'Question not available',
                        answer: card.answer || ''
                    }));
                } catch (error) {
                    logger.error('[AI Doubt] AI generation failed for flashcards, using fallback');
                    return this.generateFallbackFlashcards(text);
                }
            },
            (result) => this.validateFlashcards(result),
            'Flashcards',
            3
        );
    }

    async generateQuiz(text: string, userId?: string, userType?: 'STUDENT' | 'FACULTY'): Promise<QuizQuestion[]> {
        logger.info('[AI Doubt] Generating Quiz with retry mechanism');
        
        return this.generateWithRetry(
            async () => {
                const prompt = `You are a quiz generator. Your ONLY job is to output valid JSON. Nothing else.

CONTENT TO CREATE QUIZ FROM:
${text.substring(0, 2000)}

TASK: Create exactly 10 multiple choice quiz questions based on this content.

REQUIREMENTS FOR EACH QUESTION:
- id: question number as string ("1" to "10")
- question: a clear question about the content
- options: array of exactly 4 answer options
- correctAnswer: index of correct answer (0, 1, 2, or 3)
- explanation: why this answer is correct

CRITICAL - YOU MUST OUTPUT ONLY VALID JSON:
- Start with [ character
- End with ] character
- No text before the [
- No text after the ]
- No markdown code blocks
- No explanations
- No line breaks inside string values
- Use only straight quotes "
- Properly escape all special characters

VALID JSON EXAMPLE:
[{"id":"1","question":"What is photosynthesis?","options":["Process converting light to energy","Process of digestion","Process of respiration","Process of fermentation"],"correctAnswer":0,"explanation":"Photosynthesis converts light energy into chemical energy in plants."},{"id":"2","question":"Where does it occur?","options":["Mitochondria","Chloroplasts","Nucleus","Ribosome"],"correctAnswer":1,"explanation":"Photosynthesis occurs in chloroplasts of plant cells."}]

NOW OUTPUT ONLY THE JSON ARRAY WITH 10 QUESTIONS:`;

                try {
                    const response = await aiOrchestrationService.getAIResponse(prompt, 4096);

                    // Track token usage if user information is provided
                    if (userId && userType && response.tokensUsed) {
                        await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, response.tokensUsed);
                    }

                    const result = this.parseJSON(response.content, this.generateFallbackQuiz(text));
                    
                    // Ensure each question has exactly 4 options
                    return result.map((q, index) => ({
                        id: q.id || `${index + 1}`,
                        question: q.question || 'Question not available',
                        options: Array.isArray(q.options) && q.options.length === 4 
                            ? q.options 
                            : ['Option A', 'Option B', 'Option C', 'Option D'],
                        correctAnswer: typeof q.correctAnswer === 'number' ? q.correctAnswer : 0,
                        explanation: q.explanation || 'Explanation not provided'
                    }));
                } catch (error) {
                    logger.error('[AI Doubt] AI generation failed for quiz, using fallback');
                    return this.generateFallbackQuiz(text);
                }
            },
            (result) => this.validateQuiz(result),
            'Quiz',
            3
        );
    }

    async chatWithDocument(
        text: string, 
        question: string, 
        messages: ChatMessage[], 
        userId?: string, 
        userType?: 'STUDENT' | 'FACULTY'
    ): Promise<string> {
        logger.info('[AI Doubt] Processing chat with document');
        
        // Build context from conversation history (last 10 messages)
        const conversationHistory = messages.slice(-10).map(msg => ({
            role: msg.role,
            content: msg.content
        }));

        // Add current question
        conversationHistory.push({
            role: 'user',
            content: question
        });

        try {
            const result = await aiOrchestrationService.chat(conversationHistory, 512);
            
            // Track token usage if user information is provided
            if (userId && userType && result.tokensUsed) {
                await trackTokens(userId, userType, AI_FEATURES.AI_DOUBT, result.tokensUsed);
            }
            
            logger.info('[AI Doubt] Chat response generated');
            return result.content;
        } catch (error) {
            logger.error('[AI Doubt] Chat failed');
            return "I'm sorry, I'm having trouble processing your question right now. Please try again later.";
        }
    }

    // Helper methods
    private cleanMarkdownForSpeech(text: string): string {
        return text
            // Remove bold/italic markdown (**text**, *text*, __text__, _text_)
            .replace(/\*\*([^*]+)\*\*/g, '$1')
            .replace(/\*([^*]+)\*/g, '$1')
            .replace(/__([^_]+)__/g, '$1')
            .replace(/_([^_]+)_/g, '$1')
            // Remove headers (# Header, ## Header, etc.)
            .replace(/^#{1,6}\s+/gm, '')
            // Remove inline code (`code`)
            .replace(/`([^`]+)`/g, '$1')
            // Remove links [text](url) - keep only text
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
            // Remove bullet points and list markers
            .replace(/^\s*[-*+]\s+/gm, '')
            .replace(/^\s*\d+\.\s+/gm, '')
            // Remove extra whitespace
            .replace(/\s+/g, ' ')
            .trim();
    }

    private getFallbackForType(type: string, text: string): any {
        switch (type) {
            case 'mindmap':
                return this.generateFallbackMindMap(text);
            case 'flashcards':
                return this.generateFallbackFlashcards(text);
            case 'quiz':
                return this.generateFallbackQuiz(text);
            default:
                return null;
        }
    }

    private parseJSON<T>(response: string, fallback: T): T {
        try {
            // Log the raw response for debugging
            logger.info('[AI Doubt] Parsing JSON response', { 
                responseLength: response.length,
                preview: response.substring(0, 300),
                fullResponse: response.length < 2000 ? response : response.substring(0, 2000) + '...'
            });

            // Step 1: Remove markdown code blocks
            let cleaned = response.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();
            
            // Step 2: Remove common explanatory prefixes
            const jsonStartPatterns = [
                /Here is the JSON/i,
                /Here's the JSON/i,
                /The JSON is/i,
                /JSON:/i,
                /Output:/i,
                /Result:/i,
                /^Here.*?:/i,
                /^The.*?:/i
            ];
            
            for (const pattern of jsonStartPatterns) {
                if (pattern.test(cleaned)) {
                    cleaned = cleaned.replace(pattern, '').trim();
                }
            }
            
            // Step 3: Find the first { or [ and last } or ]
            const firstBrace = cleaned.indexOf('{');
            const firstBracket = cleaned.indexOf('[');
            
            let jsonStart = -1;
            if (firstBrace !== -1 && firstBracket !== -1) {
                jsonStart = Math.min(firstBrace, firstBracket);
            } else if (firstBrace !== -1) {
                jsonStart = firstBrace;
            } else if (firstBracket !== -1) {
                jsonStart = firstBracket;
            }
            
            if (jsonStart === -1) {
                logger.warn('[AI Doubt] No JSON structure found in response');
                return fallback;
            }
            
            // Remove text before JSON
            if (jsonStart > 0) {
                cleaned = cleaned.substring(jsonStart);
            }
            
            // Step 4: Find matching closing bracket/brace
            let jsonEnd = -1;
            let braceCount = 0;
            let bracketCount = 0;
            let inString = false;
            let escapeNext = false;
            
            for (let i = 0; i < cleaned.length; i++) {
                const char = cleaned[i];
                
                // Handle escape sequences
                if (escapeNext) {
                    escapeNext = false;
                    continue;
                }
                
                if (char === '\\') {
                    escapeNext = true;
                    continue;
                }
                
                // Track string state
                if (char === '"' && !escapeNext) {
                    inString = !inString;
                    continue;
                }
                
                // Only count braces/brackets outside of strings
                if (!inString) {
                    if (char === '{') braceCount++;
                    if (char === '}') {
                        braceCount--;
                        if (braceCount === 0 && bracketCount === 0) {
                            jsonEnd = i + 1;
                            break;
                        }
                    }
                    if (char === '[') bracketCount++;
                    if (char === ']') {
                        bracketCount--;
                        if (braceCount === 0 && bracketCount === 0) {
                            jsonEnd = i + 1;
                            break;
                        }
                    }
                }
            }
            
            // If we found a proper closing bracket/brace, use it
            if (jsonEnd > 0) {
                cleaned = cleaned.substring(0, jsonEnd);
            } else {
                // Fallback: use last } or ]
                const lastBrace = cleaned.lastIndexOf('}');
                const lastBracket = cleaned.lastIndexOf(']');
                jsonEnd = Math.max(lastBrace, lastBracket);
                
                if (jsonEnd > 0) {
                    cleaned = cleaned.substring(0, jsonEnd + 1);
                }
            }
            
            logger.info('[AI Doubt] Cleaned JSON', {
                originalLength: response.length,
                cleanedLength: cleaned.length,
                preview: cleaned.substring(0, 200)
            });
            
            // Step 5: Try to parse the cleaned JSON
            let parsed: any;
            try {
                parsed = JSON.parse(cleaned);
            } catch (parseError) {
                logger.warn('[AI Doubt] First JSON parse attempt failed, trying with character fixes');
                
                // Try to fix common issues
                let fixed = cleaned;
                
                // Fix common encoding issues
                fixed = fixed.replace(/[\u201C\u201D]/g, '"'); // Smart quotes to regular quotes
                fixed = fixed.replace(/[\u2018\u2019]/g, "'"); // Smart single quotes
                fixed = fixed.replace(/\n/g, '\\n'); // Newlines in strings
                fixed = fixed.replace(/\r/g, '\\r'); // Carriage returns
                fixed = fixed.replace(/\t/g, '\\t'); // Tabs
                
                try {
                    parsed = JSON.parse(fixed);
                } catch (secondError) {
                    logger.warn('[AI Doubt] Second parse attempt failed, trying regex extraction');
                    
                    // Last resort: try to extract JSON with regex
                    const jsonMatch = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
                    if (jsonMatch) {
                        try {
                            parsed = JSON.parse(jsonMatch[0]);
                        } catch (regexError) {
                            logger.warn('[AI Doubt] Regex extraction failed, attempting aggressive reconstruction');
                            
                            // Try to reconstruct from partial JSON
                            try {
                                // If it's an array, try to extract individual objects
                                if (cleaned.includes('[')) {
                                    const arrayMatch = cleaned.match(/\[([\s\S]*)\]/);
                                    if (arrayMatch) {
                                        const content = arrayMatch[1];
                                        // Try to find individual objects
                                        const objects = content.match(/\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/g);
                                        if (objects && objects.length > 0) {
                                            const validObjects = [];
                                            for (const obj of objects) {
                                                try {
                                                    validObjects.push(JSON.parse(obj));
                                                } catch (e) {
                                                    // Skip invalid objects
                                                }
                                            }
                                            if (validObjects.length > 0) {
                                                logger.info('[AI Doubt] Reconstructed array from partial JSON', { count: validObjects.length });
                                                parsed = validObjects;
                                            } else {
                                                throw secondError;
                                            }
                                        } else {
                                            throw secondError;
                                        }
                                    } else {
                                        throw secondError;
                                    }
                                } else {
                                    throw secondError;
                                }
                            } catch (reconstructError) {
                                throw secondError;
                            }
                        }
                    } else {
                        throw parseError;
                    }
                }
            }
            
            // Step 6: Validate and normalize the parsed data
            if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].question) {
                // Check if this is a quiz (has options) or flashcard (has answer)
                const isQuiz = parsed[0].options !== undefined;
                const isFlashcard = parsed[0].answer !== undefined;
                
                if (isQuiz) {
                    // This is a quiz - ensure each question has required fields
                    const validated = parsed.map((q, index) => ({
                        id: q.id || `${index + 1}`,
                        question: q.question || 'Question not available',
                        options: Array.isArray(q.options) && q.options.length === 4 
                            ? q.options 
                            : ['Option A', 'Option B', 'Option C', 'Option D'],
                        correctAnswer: typeof q.correctAnswer === 'number' ? q.correctAnswer : 0,
                        explanation: q.explanation || 'Explanation not provided'
                    }));
                    
                    logger.info('[AI Doubt] Successfully parsed and validated quiz questions', { count: validated.length });
                    return validated as T;
                } else if (isFlashcard) {
                    // This is a flashcard - ensure each card has question and answer
                    const validated = parsed.map((card, index) => ({
                        id: card.id || `${index + 1}`,
                        question: card.question || 'Question not available',
                        answer: card.answer || 'Answer not available'
                    }));
                    
                    logger.info('[AI Doubt] Successfully parsed and validated flashcards', { count: validated.length });
                    return validated as T;
                }
            }
            
            // Validation for mind map
            if (parsed.id && parsed.label) {
                logger.info('[AI Doubt] Successfully parsed mind map', { 
                    label: parsed.label,
                    childrenCount: parsed.children?.length || 0
                });
                return parsed;
            }
            
            logger.info('[AI Doubt] JSON parsed successfully');
            return parsed;
            
        } catch (error) {
            logger.error('[AI Doubt] JSON parse error - using fallback', { 
                error: error instanceof Error ? error.message : 'Unknown error',
                responsePreview: response.substring(0, 500),
                fullResponse: response.length < 1000 ? response : response.substring(0, 1000) + '...'
            });
            return fallback;
        }
    }

    // Fallback methods - Generate from actual content, not generic labels
    generateFallbackMindMap(text: string): MindMapNode {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
        const words = text.split(/\s+/);
        
        // Extract key terms from the text
        const wordFreq: { [key: string]: number } = {};
        words.forEach(word => {
            const cleaned = word.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (cleaned.length > 4) {
                wordFreq[cleaned] = (wordFreq[cleaned] || 0) + 1;
            }
        });
        
        const keyTerms = Object.entries(wordFreq)
            .filter(([_, count]) => count > 1)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([word]) => word.charAt(0).toUpperCase() + word.slice(1));
        
        // Use the first few words of the text as the main topic (not "Document Analysis")
        const mainTopic = text.split(/\s+/).slice(0, 3).join(' ').replace(/[^a-zA-Z0-9\s]/g, '');
        
        return {
            id: 'root',
            label: mainTopic || 'Main Topic',
            children: [
                {
                    id: '1',
                    label: keyTerms[0] || sentences[0]?.substring(0, 40) || 'Concept 1',
                    children: [
                        { id: '1.1', label: keyTerms[1] || sentences[1]?.substring(0, 40) || 'Detail 1' },
                        { id: '1.2', label: keyTerms[2] || sentences[2]?.substring(0, 40) || 'Detail 2' }
                    ]
                },
                {
                    id: '2',
                    label: keyTerms[3] || sentences[3]?.substring(0, 40) || 'Concept 2',
                    children: [
                        { id: '2.1', label: keyTerms[4] || sentences[4]?.substring(0, 40) || 'Detail 3' },
                        { id: '2.2', label: keyTerms[5] || sentences[5]?.substring(0, 40) || 'Detail 4' }
                    ]
                },
                {
                    id: '3',
                    label: keyTerms[6] || sentences[6]?.substring(0, 40) || 'Concept 3',
                    children: [
                        { id: '3.1', label: keyTerms[7] || sentences[7]?.substring(0, 40) || 'Detail 5' }
                    ]
                }
            ]
        };
    }

    generateFallbackAudio(text: string): string {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
        const preview = sentences.slice(0, 15).join('. ');
        return `This content explores several important topics. ${preview}. These concepts are fundamental to understanding the subject matter. The information presented covers various aspects and provides comprehensive insights. Understanding these principles is essential for mastering the topic. The content delves into detailed explanations and practical applications. Each section builds upon previous knowledge to create a complete picture. This thorough examination ensures a deep understanding of all key concepts.`;
    }

    generateFallbackVideo(text: string): string {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
        return `Scene 1: Introduction - Opening overview of the main topic and its importance. ${sentences[0] || 'Key concepts are introduced'}.\n\nScene 2: Core Concepts - Detailed explanation of fundamental principles. ${sentences[1] || 'Main ideas are explored'}.\n\nScene 3: Key Details - In-depth analysis of specific aspects. ${sentences[2] || 'Important details are examined'}.\n\nScene 4: Practical Applications - Real-world examples and use cases. ${sentences[3] || 'Applications are demonstrated'}.\n\nScene 5: Conclusion - Summary of key takeaways and final thoughts. ${sentences[4] || 'Main points are reinforced'}.`;
    }

    generateFallbackFlashcards(text: string): Flashcard[] {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20).slice(0, 5);
        return sentences.map((sentence, i) => ({
            id: `${i + 1}`,
            question: `What does the content say about: ${sentence.substring(0, 50)}...?`,
            answer: sentence.trim()
        }));
    }

    generateFallbackQuiz(text: string): QuizQuestion[] {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
        const words = text.split(/\s+/).filter(w => w.length > 4);
        
        // Extract key terms (words that appear multiple times)
        const wordFreq: { [key: string]: number } = {};
        words.forEach(word => {
            const cleaned = word.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (cleaned.length > 4) {
                wordFreq[cleaned] = (wordFreq[cleaned] || 0) + 1;
            }
        });
        
        const keyTerms = Object.keys(wordFreq)
            .filter(word => wordFreq[word] > 1)
            .slice(0, 15);
        
        const questions: QuizQuestion[] = [];
        
        // Generate 10 questions
        for (let i = 0; i < 10; i++) {
            const sentenceIndex = Math.min(i, sentences.length - 1);
            const termIndex = Math.min(i, keyTerms.length - 1);
            
            if (i < 3) {
                // First 3 questions about main concepts
                questions.push({
                    id: `${i + 1}`,
                    question: `What is ${i === 0 ? 'the primary focus' : i === 1 ? 'a key concept discussed' : 'an important aspect'} of this content?`,
                    options: [
                        sentences[sentenceIndex]?.substring(0, 60) || 'Main concept from the content',
                        'Unrelated topic A',
                        'Unrelated topic B',
                        'Unrelated topic C'
                    ],
                    correctAnswer: 0,
                    explanation: 'This is a key concept based on the content and its main themes.'
                });
            } else if (i < 7) {
                // Middle questions about specific terms
                questions.push({
                    id: `${i + 1}`,
                    question: `Which concept is emphasized in this content?`,
                    options: [
                        'Unrelated concept A',
                        keyTerms[termIndex]?.charAt(0).toUpperCase() + keyTerms[termIndex]?.slice(1) || 'Key concept',
                        'Unrelated concept B',
                        'Unrelated concept C'
                    ],
                    correctAnswer: 1,
                    explanation: 'This concept appears multiple times throughout the content and is a central topic.'
                });
            } else {
                // Last questions about details
                questions.push({
                    id: `${i + 1}`,
                    question: `Based on the content, which statement is most accurate?`,
                    options: [
                        'Incorrect statement A',
                        'Incorrect statement B',
                        sentences[sentenceIndex]?.substring(0, 60) || 'Statement from the content',
                        'Incorrect statement C'
                    ],
                    correctAnswer: 2,
                    explanation: 'This statement accurately reflects information presented in the content.'
                });
            }
        }
        
        return questions;
    }
}

export default new AiDoubtService();