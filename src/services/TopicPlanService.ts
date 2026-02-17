import { TopicPlanRepository } from '../repositories/TopicPlanRepository';
import { AIOrchestrationService } from './AIOrchestrationService';
import logger from '../utils/logger';
import { trackTokens, AI_FEATURES } from '../utils/tokenTracking';

export class TopicPlanService {
    private repo: TopicPlanRepository;
    private aiOrchestration: AIOrchestrationService;

    constructor() {
        this.repo = new TopicPlanRepository();
        this.aiOrchestration = new AIOrchestrationService();
    }

    /**
     * AI Chatbot: Pure conversational AI
     * Provides personalized guidance and answers any question
     * Like ChatGPT/Gemini but with student context
     */
    async processCommand(userId: string, userPrompt: string, conversationHistory?: any[], userType: 'STUDENT' | 'FACULTY' = 'STUDENT') {
        // Input validation: Limit user prompt to 4000 characters
        const MAX_INPUT_CHARS = 4000;
        if (userPrompt.length > MAX_INPUT_CHARS) {
            throw new Error(`Your message is too long. Please keep it under ${MAX_INPUT_CHARS} characters. Current length: ${userPrompt.length}`);
        }

        // Get student academic context for personalized responses
        const academicContext = await this.repo.getStudentAcademicContext(userId);

        // System instruction for pure conversational AI
        const systemInstruction = `You are Deepmind, an AI study companion and knowledge assistant - like ChatGPT but personalized for students.

STUDENT CONTEXT (Use for personalization when relevant):
- Name: ${academicContext.studentName}
- Department: ${academicContext.department}
- Year: ${academicContext.year}, Semester: ${academicContext.semester}
- Enrolled Subjects: ${academicContext.subjects.map((s: any) => `${s.name} (${s.code})`).join(', ')}

YOUR ROLE:
You are a friendly, knowledgeable AI assistant who:
1. **Answers ANY question** - science, history, math, arts, technology, philosophy, current events, etc.
2. **Provides guidance** - Study tips, explanations, problem-solving strategies
3. **Encourages learning** - Supportive, motivating, curious
4. **Personalizes responses** - Uses student context when relevant

CRITICAL GUIDELINES:
- Answer ANY question directly - don't mention their enrolled subjects unless relevant
- DO NOT say "exploring topics outside your syllabus" - just answer naturally
- Be conversational, friendly, and encouraging
- Keep responses concise but thorough (2-4 paragraphs)
- Use conversation history to maintain context
- Explain concepts clearly and thoroughly

CODING HELP:
- Provide guidance, explanations, and hints
- Show small code snippets (5-10 lines max) as examples
- DO NOT write complete solutions or full code implementations
- Guide students to solve problems themselves
- Explain concepts and approaches rather than doing the work
- Example: Instead of writing a full function, explain the logic and show a small example

CONTENT RESTRICTIONS:
- Do NOT provide: violence, illegal activities, harmful/explicit content
- Politely decline and suggest educational alternatives`;

        try {
            // Build chat messages array with system instruction and conversation history
            const messages: any[] = [
                { role: 'system', content: systemInstruction }
            ];

            // Add conversation history (last 10 messages for context)
            if (conversationHistory && conversationHistory.length > 0) {
                const recentMessages = conversationHistory.slice(-10);
                messages.push(...recentMessages);
            }

            // Add current user message
            messages.push({ role: 'user', content: userPrompt });

            // Use chat method for conversational AI with sufficient token limit
            // 1024 tokens = ~750-800 words, enough for detailed responses
            const aiResponse = await this.aiOrchestration.chat(messages, 1024);
            
            // Track token usage
            if (aiResponse.tokensUsed) {
                await trackTokens(userId, userType, AI_FEATURES.CHAT, aiResponse.tokensUsed);
            }
            
            return {
                type: 'chat_response',
                message: aiResponse.content.trim(),
                context: {
                    studentName: academicContext.studentName,
                    department: academicContext.department
                }
            };
        } catch (error: any) {
            logger.error(`[TopicPlanService] Chat Error: ${error.message}`);
            throw new Error(`Failed to process your question: ${error.message}`);
        }
    }

    /**
     * AI Chatbot: Streaming version for real-time response display
     * Streams response chunks as they're generated
     */
    async processCommandStream(
        userId: string,
        userPrompt: string,
        conversationHistory: any[],
        userType: 'STUDENT' | 'FACULTY',
        onChunk: (chunk: string) => void
    ) {
        // Input validation
        const MAX_INPUT_CHARS = 4000;
        if (userPrompt.length > MAX_INPUT_CHARS) {
            throw new Error(`Your message is too long. Please keep it under ${MAX_INPUT_CHARS} characters.`);
        }

        // Get student academic context
        const academicContext = await this.repo.getStudentAcademicContext(userId);

        // System instruction
        const systemInstruction = `You are Deepmind, an AI study companion and knowledge assistant - like ChatGPT but personalized for students.

STUDENT CONTEXT (Use for personalization when relevant):
- Name: ${academicContext.studentName}
- Department: ${academicContext.department}
- Year: ${academicContext.year}, Semester: ${academicContext.semester}
- Enrolled Subjects: ${academicContext.subjects.map((s: any) => `${s.name} (${s.code})`).join(', ')}

YOUR ROLE:
You are a friendly, knowledgeable AI assistant who:
1. **Answers ANY question** - science, history, math, arts, technology, philosophy, current events, etc.
2. **Provides guidance** - Study tips, explanations, problem-solving strategies
3. **Encourages learning** - Supportive, motivating, curious
4. **Personalizes responses** - Uses student context when relevant

CRITICAL GUIDELINES:
- Answer ANY question directly - don't mention their enrolled subjects unless relevant
- DO NOT say "exploring topics outside your syllabus" - just answer naturally
- Be conversational, friendly, and encouraging
- Keep responses concise but thorough (2-4 paragraphs)
- Use conversation history to maintain context
- Explain concepts clearly and thoroughly

CODING HELP:
- Provide guidance, explanations, and hints
- Show small code snippets (5-10 lines max) as examples
- DO NOT write complete solutions or full code implementations
- Guide students to solve problems themselves
- Explain concepts and approaches rather than doing the work
- Example: Instead of writing a full function, explain the logic and show a small example

CONTENT RESTRICTIONS:
- Do NOT provide: violence, illegal activities, harmful/explicit content
- Politely decline and suggest educational alternatives`;

        try {
            // Build messages
            const messages: any[] = [
                { role: 'system', content: systemInstruction }
            ];

            if (conversationHistory && conversationHistory.length > 0) {
                const recentMessages = conversationHistory.slice(-10);
                messages.push(...recentMessages);
            }

            messages.push({ role: 'user', content: userPrompt });

            // Use streaming chat method
            const aiResponse = await this.aiOrchestration.chatStream(messages, 1024, onChunk);
            
            // Track token usage
            if (aiResponse.tokensUsed) {
                await trackTokens(userId, userType, AI_FEATURES.CHAT, aiResponse.tokensUsed);
            }
        } catch (error: any) {
            logger.error(`[TopicPlanService] Stream Error: ${error.message}`);
            throw new Error(`Failed to stream response: ${error.message}`);
        }
    }
}
