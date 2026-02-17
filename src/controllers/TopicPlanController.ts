import { Request, Response } from 'express';
import { TopicPlanService } from '../services/TopicPlanService';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';

/**
 * TopicPlanController - Pure AI Chatbot
 * Simplified to only handle chat commands
 */
export class TopicPlanController {
    private topicPlanService = new TopicPlanService();
    private userRepo = new UserRepository();

    /**
     * POST /api/topic-plans/command
     * Pure AI Chatbot - Answers any question with personalized context
     * Accepts conversation history for context awareness
     */
    public executeChatCommand = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });

            const { prompt, conversationHistory, stream } = req.body;
            const userType = user.role === 'faculty' ? 'FACULTY' : 'STUDENT';
            
            // If streaming is requested, set up SSE
            if (stream) {
                res.setHeader('Content-Type', 'text/event-stream');
                res.setHeader('Cache-Control', 'no-cache');
                res.setHeader('Connection', 'keep-alive');
                res.setHeader('Access-Control-Allow-Origin', '*');

                try {
                    await this.topicPlanService.processCommandStream(
                        user.id,
                        prompt,
                        conversationHistory,
                        userType,
                        (chunk: string) => {
                            res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
                        }
                    );
                    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
                    res.end();
                } catch (error: any) {
                    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
                    res.end();
                }
                return res;
            }

            // Non-streaming response
            const result = await this.topicPlanService.processCommand(user.id, prompt, conversationHistory, userType);
            return res.status(200).json({ success: true, message: 'Command executed', data: result });
        } catch (error: any) {
            logger.error('Chat command execution failed:', error);
            return res.status(400).json({ success: false, message: error.message });
        }
    };
}