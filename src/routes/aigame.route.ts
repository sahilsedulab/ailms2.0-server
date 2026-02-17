import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import multer from 'multer';
import path from 'path';
import { GameController } from '../controllers/AiGameController';
import { authenticate } from '../middlewares/rbac';
import { getUploadSubDir, ensureDirectoryExists, generateUniqueFilename } from '../utils/uploadPaths';

// Configure Multer for Temporary Voice Storage
// This saves the audio file briefly so the GeminiService can read it
const uploadDir = getUploadSubDir('temp');
ensureDirectoryExists(uploadDir);

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // CRITICAL: Ensure directory exists before each upload
        ensureDirectoryExists(uploadDir);
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Generate URL-safe filename for audio files
        const safeFilename = generateUniqueFilename(file.originalname || 'audio.m4a');
        cb(null, safeFilename);
    }
});

const upload = multer({ storage: storage });

export const createGameRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new GameController();

    /**
     * Start a new Game Session
     * POST /api/games/start
     * Body: { topic: "React Native" }
     * Response: Session ID + First Question + Audio URL
     */
    router.post('/start', authenticate(keycloak), controller.startGame.bind(controller));

    /**
     * Generate Practice Question (NO DATABASE OPERATIONS)
     * POST /api/games/practice/question
     * Body: { topic: "React Native", difficulty: "medium" }
     * Response: Question + Options + Audio URL (no session, no DB saves)
     * 
     * This endpoint is perfect for practice mode where results don't need to be tracked.
     */
    router.post('/practice/question', authenticate(keycloak), controller.generatePracticeQuestion.bind(controller));

    /**
     * Submit a Voice Answer
     * POST /api/games/answer
     * Body: form-data { sessionId: "uuid" }
     * File: form-data { audio: File }
     * * Note: 'upload.single('audio')' handles the file upload before the controller runs.
     * The string 'audio' must match the name field in your frontend FormData.
     */
    router.post(
        '/answer', 
        authenticate(keycloak), 
        upload.single('audio'), 
        controller.submitAnswer.bind(controller)
    );

    return router;
};