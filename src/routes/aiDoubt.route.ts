import { Router } from 'express';
import * as KeycloakModule from 'keycloak-connect';
import aiDoubtController from '../controllers/AiDoubtController';
import { checkRole, attachUser } from '../middlewares/rbac';
import { UserRole } from '../types/permissions.type';
import { aiDoubtErrorHandler } from '../middlewares/aiDoubtErrorHandler';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { getUploadSubDir, ensureDirectoryExists, sanitizeFilename } from '../utils/uploadPaths';

type KeycloakInstance = KeycloakModule.Keycloak;

// Ensure ai-doubts directory exists
const aiDoubtsDir = getUploadSubDir('ai-doubts');
ensureDirectoryExists(aiDoubtsDir);

// Configure multer for PDF uploads with filename sanitization
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // CRITICAL: Ensure directory exists before each upload
        ensureDirectoryExists(aiDoubtsDir);
        cb(null, aiDoubtsDir);
    },
    filename: (req, file, cb) => {
        // Sanitize filename and add UUID for uniqueness
        const sanitized = sanitizeFilename(file.originalname);
        const ext = path.extname(sanitized);
        const nameWithoutExt = path.basename(sanitized, ext);
        const uniqueName = `${nameWithoutExt}-${uuidv4()}${ext}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 100 * 1024 * 1024 // 100MB limit
    },
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed'));
        }
    }
});

export const createAiDoubtRoutes = (keycloak: KeycloakInstance): Router => {
    const router = Router();

    // All routes require student role
    const studentOnly = checkRole(keycloak, UserRole.STUDENT);

    // Upload document (PDF)
    router.post(
        '/upload',
        ...studentOnly,
        attachUser,
        upload.single('document'),
        aiDoubtController.uploadDocument
    );

    // Process document with AI
    router.post(
        '/process',
        ...studentOnly,
        attachUser,
        aiDoubtController.processDocument
    );

    // Get generated content for a document
    router.get(
        '/content/:documentId',
        ...studentOnly,
        attachUser,
        aiDoubtController.getContent
    );

    // Chat with document
    router.post(
        '/chat',
        ...studentOnly,
        attachUser,
        aiDoubtController.chat
    );

    // Get my documents
    router.get(
        '/documents',
        ...studentOnly,
        attachUser,
        aiDoubtController.getMyDocuments
    );

    // Delete document
    router.delete(
        '/documents/:documentId',
        ...studentOnly,
        attachUser,
        aiDoubtController.deleteDocument
    );

    // Generate content from text topic (no PDF required)
    router.post(
        '/generate-from-topic',
        ...studentOnly,
        attachUser,
        aiDoubtController.generateFromTopic
    );

    // Error handler for multer errors
    router.use(aiDoubtErrorHandler);

    return router;
};
