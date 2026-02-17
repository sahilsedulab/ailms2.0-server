import { Request, Response } from 'express';
import { AiDoubtDocumentRepository } from '../repositories/AiDoubtDocumentRepository';
import { AiDoubtContentRepository } from '../repositories/AiDoubtContentRepository';
import aiDoubtService from '../services/AiDoubtService';
import geminiService from '../services/GeminiService';
import pdfService from '../services/PdfService';
import { deleteFileByRelativePath } from '../utils/uploadPaths';
import logger from '../utils/logger';
import * as fs from 'fs';
import * as path from 'path';
import { param } from '../utils/param';

export class AiDoubtController {
    private documentRepo: AiDoubtDocumentRepository;
    private contentRepo: AiDoubtContentRepository;

    constructor() {
        this.documentRepo = new AiDoubtDocumentRepository();
        this.contentRepo = new AiDoubtContentRepository();
    }

    uploadDocument = async (req: Request, res: Response): Promise<void> => {
        try {
            const user = (req as any).user;
            
            if (!req.file) {
                res.status(400).json({ error: 'No file uploaded' });
                return;
            }

            logger.info(`[AI Doubt] Document upload by user: ${user.id}`);

            const filePath = req.file.path;
            
            // Upload to Gemini File API with latest models
            let geminiFileData: { uri: string; name: string; mimeType: string } | null = null;
            try {
                geminiFileData = await geminiService.uploadFile(
                    filePath,
                    'application/pdf',
                    req.file.originalname
                );
                logger.info(`[AI Doubt] File uploaded to Gemini File API: ${geminiFileData.uri}`);
            } catch (uploadError: any) {
                logger.warn('[AI Doubt] Gemini File API upload failed, will use text extraction only', { 
                    error: uploadError.message 
                });
            }

            // Extract text from PDF (always extract as fallback)
            const text = await pdfService.extractText(filePath);

            if (!text || text.trim().length === 0) {
                // Clean up file and Gemini upload
                const relativePath = `uploads/ai-doubts/${req.file.filename}`;
                deleteFileByRelativePath(relativePath);
                if (geminiFileData) {
                    await geminiService.deleteFile(geminiFileData.name);
                }
                res.status(400).json({ error: 'Could not extract text from PDF' });
                return;
            }

            // Save document to database with Gemini file data
            const document = await this.documentRepo.create({
                filename: req.file.filename,
                originalName: req.file.originalname,
                text,
                userId: user.id,
                processed: 0,
                geminiFileUri: geminiFileData?.uri,
                geminiFileName: geminiFileData?.name,
                geminiFileMimeType: geminiFileData?.mimeType
            });

            logger.info(`[AI Doubt] Document uploaded: ${document.id}, File API: ${!!geminiFileData}`);

            res.status(201).json({
                message: 'Document uploaded successfully',
                documentId: document.id,
                filename: document.originalName,
                useGeminiFileApi: !!geminiFileData
            });
        } catch (error) {
            logger.error('[AI Doubt] Upload failed', { error });
            res.status(500).json({ error: 'Failed to upload document' });
        }
    };

    processDocument = async (req: Request, res: Response): Promise<void> => {
        try {
            const { documentId } = req.body;
            const user = (req as any).user;

            logger.info(`[AI Doubt] Processing document: ${documentId}`);

            // Get document
            const document = await this.documentRepo.findById(documentId);
            
            if (!document) {
                res.status(404).json({ error: 'Document not found' });
                return;
            }

            // Check ownership
            if (document.userId !== user.id) {
                res.status(403).json({ error: 'Access denied' });
                return;
            }

            const text = document.text;

            // Generate all content using text-based methods (File API not used)
            logger.info('[AI Doubt] Generating AI content SEQUENTIALLY to avoid overloading Ollama');
            
            const userType = user.role === 'faculty' ? 'FACULTY' : 'STUDENT';
            const result: any = {};
            
            // SEQUENTIAL GENERATION - One at a time to avoid overloading Ollama
            try {
                logger.info('[AI Doubt] Step 1/5: Generating MindMap...');
                result.mindMap = await aiDoubtService.generateMindMap(text, user.id, userType);
            } catch (err) {
                logger.error('[AI Doubt] MindMap generation failed', { error: err });
                result.mindMap = null;
            }
            
            try {
                logger.info('[AI Doubt] Step 2/5: Generating Audio Overview...');
                result.audioOverview = await aiDoubtService.generateAudioOverview(text, user.id, userType);
            } catch (err) {
                logger.error('[AI Doubt] Audio Overview generation failed', { error: err });
                result.audioOverview = null;
            }
            
            try {
                logger.info('[AI Doubt] Step 3/5: Generating Video Overview...');
                result.videoOverview = await aiDoubtService.generateVideoOverview(text, user.id, userType);
            } catch (err) {
                logger.error('[AI Doubt] Video Overview generation failed', { error: err });
                result.videoOverview = null;
            }
            
            try {
                logger.info('[AI Doubt] Step 4/5: Generating Flashcards...');
                result.flashcards = await aiDoubtService.generateFlashcards(text, user.id, userType);
            } catch (err) {
                logger.error('[AI Doubt] Flashcards generation failed', { error: err });
                result.flashcards = null;
            }
            
            try {
                logger.info('[AI Doubt] Step 5/5: Generating Quiz...');
                result.quiz = await aiDoubtService.generateQuiz(text, user.id, userType);
            } catch (err) {
                logger.error('[AI Doubt] Quiz generation failed', { error: err });
                result.quiz = null;
            }

            // Save generated content
            try {
                logger.info(`[AI Doubt] Attempting to save content to database`);
                const contentToSave: any = {
                    documentId: document.id,
                    mindMap: result.mindMap || null,
                    audioOverview: result.audioOverview || null,
                    videoOverview: result.videoOverview || null,
                    flashcards: result.flashcards || null,
                    quiz: result.quiz || null,
                };
                
                logger.info(`[AI Doubt] Saving content with fields: mindMap=${!!result.mindMap}, audio=${!!result.audioOverview}, video=${!!result.videoOverview}, flashcards=${!!result.flashcards}, quiz=${!!result.quiz}`);
                const content = await this.contentRepo.create(contentToSave);
                logger.info(`[AI Doubt] Content saved successfully`);
            } catch (saveErr) {
                logger.error(`[AI Doubt] Failed to save content to database`, { error: saveErr });
                // Continue anyway - we'll return what we generated
            }

            // Mark document as processed
            try {
                await this.documentRepo.markAsProcessed(document.id);
                logger.info(`[AI Doubt] Document marked as processed`);
            } catch (markErr) {
                logger.error(`[AI Doubt] Failed to mark document as processed`, { error: markErr });
            }

            logger.info(`[AI Doubt] Document processed successfully: ${documentId}`);

            res.json({
                documentId: document.id,
                mindMap: result.mindMap,
                audioOverview: result.audioOverview,
                videoOverview: result.videoOverview,
                flashcards: result.flashcards,
                quiz: result.quiz
            });
        } catch (error) {
            logger.error('[AI Doubt] Processing failed', { error });
            res.status(500).json({ error: 'Failed to process document' });
        }
    };

    getContent = async (req: Request, res: Response): Promise<void> => {
        try {
            const documentId = param(req.params.documentId);
            const user = (req as any).user;

            const document = await this.documentRepo.findById(documentId);
            
            if (!document) {
                res.status(404).json({ error: 'Document not found' });
                return;
            }

            // Check ownership
            if (document.userId !== user.id) {
                res.status(403).json({ error: 'Access denied' });
                return;
            }

            const content = await this.contentRepo.findByDocumentId(documentId);
            
            if (!content) {
                res.status(404).json({ error: 'Content not generated yet' });
                return;
            }

            res.json({
                documentId: content.documentId,
                mindMap: content.mindMap,
                audioOverview: content.audioOverview,
                videoOverview: content.videoOverview,
                flashcards: content.flashcards,
                quiz: content.quiz
            });
        } catch (error) {
            logger.error('[AI Doubt] Get content failed', { error });
            res.status(500).json({ error: 'Failed to get content' });
        }
    };

    chat = async (req: Request, res: Response): Promise<void> => {
        try {
            const { documentId, question, history = [] } = req.body;
            const user = (req as any).user;

            logger.info(`[AI Doubt] Chat request for document: ${documentId}`);

            const document = await this.documentRepo.findById(documentId);
            
            if (!document) {
                res.status(404).json({ error: 'Document not found' });
                return;
            }

            // Check ownership
            if (document.userId !== user.id) {
                res.status(403).json({ error: 'Access denied' });
                return;
            }

            const answer = await aiDoubtService.chatWithDocument(
                document.text,
                question,
                history,
                user.id,
                user.role === 'faculty' ? 'FACULTY' : 'STUDENT'
            );

            res.json({ answer });
        } catch (error) {
            logger.error('[AI Doubt] Chat failed', { error });
            res.status(500).json({ error: 'Failed to process chat' });
        }
    };

    getMyDocuments = async (req: Request, res: Response): Promise<void> => {
        try {
            const user = (req as any).user;

            const documents = await this.documentRepo.findByUserId(user.id);

            res.json({
                documents: documents.map(doc => ({
                    id: doc.id,
                    filename: doc.originalName,
                    uploadedAt: doc.uploadedAt,
                    processed: doc.processed === 1
                }))
            });
        } catch (error) {
            logger.error('[AI Doubt] Get documents failed', { error });
            res.status(500).json({ error: 'Failed to get documents' });
        }
    };

    deleteDocument = async (req: Request, res: Response): Promise<void> => {
        try {
            const documentId = param(req.params.documentId);
            const user = (req as any).user;

            const document = await this.documentRepo.findById(documentId);
            
            if (!document) {
                res.status(404).json({ error: 'Document not found' });
                return;
            }

            // Check ownership
            if (document.userId !== user.id) {
                res.status(403).json({ error: 'Access denied' });
                return;
            }

            // Delete file from filesystem
            const relativePath = `uploads/ai-doubts/${document.filename}`;
            deleteFileByRelativePath(relativePath);

            // Delete from Gemini File API if exists
            const geminiFileName = (document as any).geminiFileName;
            if (geminiFileName) {
                await geminiService.deleteFile(geminiFileName);
                logger.info(`[AI Doubt] Gemini file deleted: ${geminiFileName}`);
            }

            // Delete content first (foreign key constraint)
            await this.contentRepo.delete(documentId);
            
            // Delete document
            await this.documentRepo.delete(documentId);

            logger.info(`[AI Doubt] Document deleted: ${documentId}`);

            res.json({ message: 'Document deleted successfully' });
        } catch (error) {
            logger.error('[AI Doubt] Delete failed', { error });
            res.status(500).json({ error: 'Failed to delete document' });
        }
    };

    generateFromTopic = async (req: Request, res: Response): Promise<void> => {
        try {
            const { topic, contentTypes = ['mindmap', 'flashcards', 'quiz', 'video', 'audio', 'chat'] } = req.body;
            const user = (req as any).user;

            if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
                res.status(400).json({ error: 'Topic is required' });
                return;
            }

            if (topic.length > 500) {
                res.status(400).json({ error: 'Topic must be less than 500 characters' });
                return;
            }

            logger.info(`[AI Doubt] Generating content from topic: "${topic.substring(0, 50)}..." by user: ${user.id}, types: ${contentTypes.join(',')}`);

            // Create a document entry for the topic (without file)
            const document = await this.documentRepo.create({
                filename: `topic-${Date.now()}.txt`,
                originalName: `Topic: ${topic.substring(0, 50)}${topic.length > 50 ? '...' : ''}`,
                text: topic,
                userId: user.id,
                processed: 0
            });

            // Generate only selected content types - SEQUENTIAL to avoid overloading Ollama
            logger.info('[AI Doubt] Generating AI content from topic SEQUENTIALLY');

            const userType = user.role === 'faculty' ? 'FACULTY' : 'STUDENT';
            const result: any = { documentId: document.id };
            let step = 1;
            const totalSteps = contentTypes.length;
            
            // SEQUENTIAL GENERATION - One at a time
            if (contentTypes.includes('mindmap')) {
                try {
                    logger.info(`[AI Doubt] Step ${step}/${totalSteps}: Generating MindMap...`);
                    result.mindMap = await aiDoubtService.generateMindMap(topic, user.id, userType);
                    logger.info(`[AI Doubt] MindMap generated successfully`);
                } catch (err) {
                    logger.error(`[AI Doubt] MindMap generation failed`, { error: err });
                    result.mindMap = null;
                }
                step++;
            }
            
            if (contentTypes.includes('audio')) {
                try {
                    logger.info(`[AI Doubt] Step ${step}/${totalSteps}: Generating Audio Overview...`);
                    result.audioOverview = await aiDoubtService.generateAudioOverview(topic, user.id, userType);
                    logger.info(`[AI Doubt] Audio Overview generated successfully`);
                } catch (err) {
                    logger.error(`[AI Doubt] Audio Overview generation failed`, { error: err });
                    result.audioOverview = null;
                }
                step++;
            }
            
            if (contentTypes.includes('video')) {
                try {
                    logger.info(`[AI Doubt] Step ${step}/${totalSteps}: Generating Video Overview...`);
                    result.videoOverview = await aiDoubtService.generateVideoOverview(topic, user.id, userType);
                    logger.info(`[AI Doubt] Video Overview generated successfully`);
                } catch (err) {
                    logger.error(`[AI Doubt] Video Overview generation failed`, { error: err });
                    result.videoOverview = null;
                }
                step++;
            }
            
            if (contentTypes.includes('flashcards')) {
                try {
                    logger.info(`[AI Doubt] Step ${step}/${totalSteps}: Generating Flashcards...`);
                    result.flashcards = await aiDoubtService.generateFlashcards(topic, user.id, userType);
                    logger.info(`[AI Doubt] Flashcards generated successfully`);
                } catch (err) {
                    logger.error(`[AI Doubt] Flashcards generation failed`, { error: err });
                    result.flashcards = null;
                }
                step++;
            }
            
            if (contentTypes.includes('quiz')) {
                try {
                    logger.info(`[AI Doubt] Step ${step}/${totalSteps}: Generating Quiz...`);
                    result.quiz = await aiDoubtService.generateQuiz(topic, user.id, userType);
                    logger.info(`[AI Doubt] Quiz generated successfully`);
                } catch (err) {
                    logger.error(`[AI Doubt] Quiz generation failed`, { error: err });
                    result.quiz = null;
                }
                step++;
            }

            // Save generated content
            try {
                logger.info(`[AI Doubt] Attempting to save content to database`);
                // Always save all fields (with null for missing ones)
                const contentToSave: any = {
                    documentId: document.id,
                    mindMap: result.mindMap || null,
                    audioOverview: result.audioOverview || null,
                    videoOverview: result.videoOverview || null,
                    flashcards: result.flashcards || null,
                    quiz: result.quiz || null,
                };
                
                logger.info(`[AI Doubt] Saving content with fields: mindMap=${!!result.mindMap}, audio=${!!result.audioOverview}, video=${!!result.videoOverview}, flashcards=${!!result.flashcards}, quiz=${!!result.quiz}`);
                const content = await this.contentRepo.create(contentToSave);
                logger.info(`[AI Doubt] Content saved successfully`);
            } catch (saveErr) {
                logger.error(`[AI Doubt] Failed to save content to database`, { error: saveErr });
                // Continue anyway - we'll return what we generated
            }

            // Mark document as processed
            try {
                await this.documentRepo.markAsProcessed(document.id);
                logger.info(`[AI Doubt] Document marked as processed`);
            } catch (markErr) {
                logger.error(`[AI Doubt] Failed to mark document as processed`, { error: markErr });
            }

            logger.info(`[AI Doubt] Content generated from topic for document: ${document.id}`);

            res.json(result);
        } catch (error) {
            logger.error('[AI Doubt] Topic generation failed', { error });
            res.status(500).json({ error: 'Failed to generate content from topic' });
        }
    };
}

export default new AiDoubtController();
