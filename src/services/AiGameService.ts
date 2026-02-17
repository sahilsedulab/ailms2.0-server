import fs from 'fs/promises';
import { QuizSessionRepository } from '../repositories/QuizSessionRepository';
import { QuizTurnRepository } from '../repositories/QuizTurnRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import logger from '../utils/logger'; // Assuming you have a logger
import { AiVoiceQuizService } from './AiVoiceQuizService';

export class AIGameService {
    private sessionRepo: QuizSessionRepository;
    private turnRepo: QuizTurnRepository;
    private studentRepo: StudentProfileRepository;
    private aiVoiceQuizService: AiVoiceQuizService;

    constructor() {
        this.sessionRepo = new QuizSessionRepository();
        this.turnRepo = new QuizTurnRepository();
        this.studentRepo = new StudentProfileRepository();
        this.aiVoiceQuizService = new AiVoiceQuizService();
    }
    //-------------------------Voice Quiz Start---------------------------

    /**
     * Starts a new Quiz Session for a student.
     * 1. Validates student.
     * 2. Creates a session entry in DB.
     * 3. Generates the first question immediately.
     */
    async startSession(userId: string, topic: string, maxScore: number = 5, difficulty: string = 'medium'): Promise<any> {
        // 1. Validate Student
        const student = await this.studentRepo.findByUserId(userId);
        if (!student) {
            throw new Error("Student profile not found. Please create a profile first.");
        }

        // 2. Create New Session
        const session = await this.sessionRepo.create({
            studentProfile: student,
            topic: topic,
            status: 'IN_PROGRESS',
            maxScore: maxScore,
            difficulty: difficulty,
            totalScore: 0,
            totalTokensConsumed: 0
        });

        logger.info(`New Game Session Started: ${session.id} for Student: ${student.id}`);

        // 3. Generate the first turn (Question + Audio)
        const firstTurn = await this.generateNextTurn(session.id, topic, difficulty);

        return {
            sessionId: session.id,
            topic: session.topic,
            maxScore: maxScore,
            difficulty: difficulty,
            currentTurn: firstTurn
        };
    }

    /**
     * Processes the Student's Voice Answer.
     * 1. Uses Gemini to listen to audio & grade it.
     * 2. Updates Score and Token usage.
     * 3. Decides if Game is Over or Continues.
     */
    async processAnswer(sessionId: string, audioFile: Express.Multer.File): Promise<any> {
        // 1. Fetch Session & Current Turn
        const session = await this.sessionRepo.findById(sessionId);
        if (!session || session.status !== 'IN_PROGRESS') {
            throw new Error("Session is not active or does not exist.");
        }

        const currentTurn = await this.turnRepo.findLatestBySession(sessionId);
        if (!currentTurn) {
            throw new Error("No active question found for this session.");
        }

        logger.info(`[AiGameService] Processing answer for session ${sessionId}, turn ${currentTurn.id}`);
        logger.info(`[AiGameService] Current question: "${currentTurn.questionText}"`);
        logger.info(`[AiGameService] Correct answer: "${currentTurn.correctAnswer}"`);

        // 2. AI Processing (Multimodal: Audio -> Logic)
        let aiResult;
        try {
            aiResult = await this.aiVoiceQuizService.processAudioAnswer(
                audioFile.path,
                currentTurn.questionText,
                currentTurn.correctAnswer
            );
            logger.info(`[AiGameService] AI Result - Transcribed: "${aiResult.transcribedText}", IsCorrect: ${aiResult.isCorrect}`);
        } catch (error) {
            logger.error("Gemini processing failed:", error);
            throw new Error("Failed to process audio answer.");
        } finally {
            // Cleanup: Remove the temp upload file to save server space
            try {
                await fs.unlink(audioFile.path);
            } catch (e) {
                logger.warn("Failed to delete temp audio file:", e);
            }
        }

        // 3. Update the Turn in DB
        await this.turnRepo.update(currentTurn.id, {
            studentAudioUrl: audioFile.path, 
            transcribedText: aiResult.transcribedText,
            isCorrect: aiResult.isCorrect,
            tokensUsed: currentTurn.tokensUsed + aiResult.tokens
        });

        logger.info(`[AiGameService] Turn ${currentTurn.id} updated with answer`);

        // 4. Update Session Stats (Score & Global Token Count)
        let newScore = session.totalScore;
        if (aiResult.isCorrect) {
            newScore += 1;
            logger.info(`[AiGameService] Correct answer! Score: ${newScore}/${session.maxScore}`);
        } else {
            logger.info(`[AiGameService] Incorrect answer. Score remains: ${newScore}/${session.maxScore}`);
        }

        await this.sessionRepo.update(session.id, {
            totalScore: newScore,
            totalTokensConsumed: session.totalTokensConsumed + aiResult.tokens
        });

        // 5. Check Game State (Next Question vs Game Over)
        // Count how many turns have been answered (not just created)
        const answeredTurnsCount = await this.turnRepo.countAnsweredBySession(sessionId);
        
        logger.info(`[AiGameService] Game progress: ${answeredTurnsCount}/${session.maxScore} questions answered`);
        
        if (answeredTurnsCount >= session.maxScore) {
            // --- GAME OVER ---
            logger.info(`[AiGameService] GAME OVER - All ${session.maxScore} questions answered`);
            await this.sessionRepo.update(session.id, { 
                status: 'COMPLETED',
                completedAt: new Date()
            });

            return {
                gameStatus: 'COMPLETED',
                result: {
                    isCorrect: aiResult.isCorrect,
                    studentSaid: aiResult.transcribedText,
                    correctAnswer: currentTurn.correctAnswer
                },
                summary: {
                    totalScore: newScore,
                    maxScore: session.maxScore,
                    message: newScore >= Math.ceil(session.maxScore / 2) ? "Great job!" : "Keep practicing!"
                }
            };
        } else {
            // --- CONTINUE GAME ---
            logger.info(`[AiGameService] Continuing game - generating question ${answeredTurnsCount + 1}/${session.maxScore}`);
            const nextTurn = await this.generateNextTurn(session.id, session.topic, session.difficulty || 'medium');

            return {
                gameStatus: 'CONTINUE',
                result: {
                    isCorrect: aiResult.isCorrect,
                    studentSaid: aiResult.transcribedText,
                    correctAnswer: currentTurn.correctAnswer
                },
                nextTurn: nextTurn
            };
        }
    }

    /**
     * Private Helper: Generates Question + Audio + DB Entry
     */
    private async generateNextTurn(sessionId: string, topic: string, difficulty: string = 'medium') {
        logger.info(`[AiGameService] Generating new question for session ${sessionId}, topic: ${topic}, difficulty: ${difficulty}`);
        
        // Get session to access user information for token tracking
        const session = await this.sessionRepo.findById(sessionId);
        if (!session) {
            throw new Error("Session not found");
        }

        // Get user information for token tracking
        const student = session.studentProfile;
        const userType = 'STUDENT'; // Game is only for students
        
        // 1. Generate Question JSON via Gemini
        const aiQuestion = await this.aiVoiceQuizService.generateQuestion(topic, difficulty, student.userId, userType);
        logger.info(`[AiGameService] Question generated: "${aiQuestion.question}"`);

        // 2. Generate Audio (TTS) - Use the spoken script that includes options
        const audioUrl = await this.aiVoiceQuizService.textToSpeech(aiQuestion.spokenScript);
        logger.info(`[AiGameService] Audio URL generated: ${audioUrl.substring(0, 100)}...`);

        // 3. Create Turn Record
        const turn = await this.turnRepo.create({
            session: { id: sessionId } as any, // TypeORM relation link
            questionText: aiQuestion.question,
            options: aiQuestion.options,
            correctAnswer: aiQuestion.answer,
            aiAudioUrl: audioUrl, // Frontend plays this URL
            tokensUsed: aiQuestion.tokens
        });

        logger.info(`[AiGameService] Turn created with ID: ${turn.id}`);

        // 4. Update Session Token Count (Add generation cost)
        await this.sessionRepo.update(sessionId, {
            totalTokensConsumed: session.totalTokensConsumed + aiQuestion.tokens
        });

        // Calculate turn number based on total turns created (including current one)
        const totalTurnsCount = await this.turnRepo.countTotalBySession(sessionId);
        logger.info(`[AiGameService] This is question ${totalTurnsCount} for session ${sessionId}`);

        // Find which option index matches the correct answer
        const correctOptionIndex = aiQuestion.options.findIndex(opt => opt === aiQuestion.answer);
        const correctOptionLetter = correctOptionIndex >= 0 ? String.fromCharCode(65 + correctOptionIndex) : 'A'; // A, B, C, D

        return {
            turnId: turn.id,
            aiTranscribedText: aiQuestion.question,
            options: aiQuestion.options,
            audioUrl: audioUrl,
            turnNumber: totalTurnsCount, // This is the question number being asked
            correctOption: correctOptionLetter, // 'A', 'B', 'C', or 'D' for local validation
            correctAnswer: aiQuestion.answer // Full text of correct answer for fuzzy matching
        };
    }

    /**
     * Generate Practice Question (NO DATABASE OPERATIONS)
     * This method generates a question without saving anything to the database.
     * Perfect for practice mode where results don't need to be tracked.
     */
    async generatePracticeQuestion(userId: string, topic: string, difficulty: string = 'medium'): Promise<any> {
        logger.info(`[AiGameService] Generating practice question for user ${userId}, topic: ${topic}, difficulty: ${difficulty}`);
        
        try {
            // 1. Generate Question JSON via Gemini (no DB save)
            const aiQuestion = await this.aiVoiceQuizService.generateQuestion(topic, difficulty, userId, 'STUDENT');
            logger.info(`[AiGameService] Practice question generated: "${aiQuestion.question}"`);

            // 2. Generate Audio (TTS)
            const audioUrl = await this.aiVoiceQuizService.textToSpeech(aiQuestion.spokenScript);
            logger.info(`[AiGameService] Audio URL generated for practice question`);

            // 3. Find which option index matches the correct answer
            const correctOptionIndex = aiQuestion.options.findIndex(opt => opt === aiQuestion.answer);
            const correctOptionLetter = correctOptionIndex >= 0 ? String.fromCharCode(65 + correctOptionIndex) : 'A';

            // 4. Return question data (no DB operations)
            return {
                question: aiQuestion.question,
                options: aiQuestion.options,
                audioUrl: audioUrl,
                correctOption: correctOptionLetter,
                correctAnswer: aiQuestion.answer,
                tokensUsed: aiQuestion.tokens
            };
        } catch (error: any) {
            logger.error(`[AiGameService] Practice question generation failed: ${error.message}`);
            throw new Error("Failed to generate practice question");
        }
    }
};