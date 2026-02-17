import { Request, Response } from 'express';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { AIGameService } from '../services/AiGameService';

// Initialize services
const aigameService = new AIGameService();
const userRepository = new UserRepository();

export class GameController {

    /**
     * Start a new Game
     * POST /api/games/start
     * Body: { topic: "NodeJS" }
     */
    public async startGame(req: Request, res: Response): Promise<Response> {
        try {
            // 1. Get Authenticated User ID from Token
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            // 2. Find the internal User entity
            // We need the database ID (uuid), not just the keycloak ID
            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            // 3. Extract Topic, MaxScore, and Difficulty
            const { topic, maxScore = 5, difficulty = 'medium' } = req.body;
            if (!topic) {
                return res.status(400).json({ message: 'Topic is required' });
            }
            
            // Validate maxScore
            const validMaxScores = [5, 10, 15, 20];
            const finalMaxScore = validMaxScores.includes(maxScore) ? maxScore : 5;
            
            // Validate difficulty
            const validDifficulties = ['easy', 'medium', 'hard'];
            const finalDifficulty = validDifficulties.includes(difficulty) ? difficulty : 'medium';
            
            // 4. Call Service to Start Session
            // This generates the first question + audio immediately
            const result = await aigameService.startSession(user.id, topic, finalMaxScore, finalDifficulty);
            
            return res.status(200).json(result);

        } catch (error: any) {
            logger.error('Error starting game:', error);
            
            // Handle expected errors gracefully
            if (error.message.includes("Student profile not found")) {
                return res.status(400).json({ 
                    message: "You must create a Student Profile before playing." 
                });
            }
            
            return res.status(500).json({ message: 'Failed to start game' });
        }
    }

    /**
     * Generate Practice Question (NO DATABASE OPERATIONS)
     * POST /api/games/practice/question
     * Body: { topic: "NodeJS", difficulty: "medium" }
     * 
     * This endpoint generates questions for practice mode without saving anything to the database.
     * Perfect for quick practice sessions where results don't need to be tracked.
     */
    public async generatePracticeQuestion(req: Request, res: Response): Promise<Response> {
        try {
            // 1. Get Authenticated User ID from Token
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            // 2. Find the internal User entity
            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            // 3. Extract Topic and Difficulty
            const { topic, difficulty = 'medium' } = req.body;
            if (!topic) {
                return res.status(400).json({ message: 'Topic is required' });
            }
            
            // Validate difficulty
            const validDifficulties = ['easy', 'medium', 'hard'];
            const finalDifficulty = validDifficulties.includes(difficulty) ? difficulty : 'medium';
            
            // 4. Generate question WITHOUT database operations
            const result = await aigameService.generatePracticeQuestion(user.id, topic, finalDifficulty);
            
            return res.status(200).json(result);

        } catch (error: any) {
            logger.error('Error generating practice question:', error);
            return res.status(500).json({ message: 'Failed to generate practice question' });
        }
    }

    /**
     * Submit Voice Answer
     * POST /api/games/answer
     * Body: Multipart Form { sessionId: "...", audio: File }
     */
    public async submitAnswer(req: Request, res: Response): Promise<Response> {
        try {
            const { sessionId } = req.body;
            const audioFile = req.file; // Populated by Multer middleware

            // 1. Validate Input
            if (!sessionId) {
                return res.status(400).json({ message: 'Session ID is required' });
            }
            if (!audioFile) {
                return res.status(400).json({ message: 'Audio file is required' });
            }

            // 2. Process Answer via Gemini Service
            // This listens to the audio, grades it, updates the DB, 
            // and returns the result + next question (if game not over)
            const result = await aigameService.processAnswer(sessionId, audioFile);

            return res.status(200).json(result);

        } catch (error: any) {
            logger.error('Error processing answer:', error);

            // Handle specific errors
            if (error.message.includes("Session is not active") || error.message.includes("No active question")) {
                return res.status(404).json({ message: error.message });
            }

            return res.status(500).json({ message: 'Error processing answer' });
        }
    }
}