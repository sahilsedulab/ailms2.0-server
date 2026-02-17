import { Request, Response } from "express";
import { StudentNoteRepository } from "../repositories/StudentNoteRepository";
import OcrService from "../services/OcrService";
import logger from "../utils/logger";
import * as fs from "fs";

export class SelfStudyController {
  /**
   * Upload a note file and automatically process OCR
   */
  async uploadNote(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ success: false, message: "No file uploaded" });
        return;
      }

      const { subject } = req.body;

      // Create note record
      const note = StudentNoteRepository.create({
        studentId: userId,
        originalFilename: file.originalname,
        filePath: file.path,
        fileSize: file.size,
        mimeType: file.mimetype,
        subject: subject || null,
        isProcessed: false,
        extractedText: null,
      });

      await StudentNoteRepository.save(note);

      logger.info(`[SelfStudy] Note uploaded`, {
        noteId: note.id,
        studentId: userId,
        filename: file.originalname,
      });

      // Automatically start OCR processing in the background
      // Don't wait for it to complete - return immediately
      SelfStudyController.processOcrInBackground(note.id, userId, file.path, file.mimetype);

      res.status(201).json({
        success: true,
        message: "Note uploaded successfully. OCR processing started...",
        data: note,
      });
    } catch (error: any) {
      logger.error("[SelfStudy] Upload note failed", { error: error.message });
      res.status(500).json({
        success: false,
        message: "Failed to upload note",
        error: error.message,
      });
    }
  }

  /**
   * Process OCR in the background (non-blocking)
   */
  private static async processOcrInBackground(
    noteId: string,
    userId: string,
    filePath: string,
    mimeType: string
  ): Promise<void> {
    try {
      logger.info(`[SelfStudy] Starting background OCR processing`, { noteId });

      // Extract text using OCR
      const extractedText = await OcrService.extractTextFromFile(
        filePath,
        mimeType,
        noteId // Pass noteId for hash caching
      );

      // Update note with extracted text
      const note = await StudentNoteRepository.findByIdAndStudentId(
        noteId,
        userId
      );

      if (note) {
        note.extractedText = extractedText;
        note.isProcessed = true;
        await StudentNoteRepository.save(note);

        logger.info(`[SelfStudy] Background OCR processing completed`, {
          noteId,
          textLength: extractedText.length,
        });

        // Emit socket event to notify client
        const io = (global as any).io;
        if (io) {
          io.to(userId).emit('ocr:completed', {
            noteId,
            extractedText,
            isProcessed: true,
          });
          logger.info(`[SelfStudy] Socket event emitted for OCR completion`, { noteId, userId });
        }
      }
    } catch (error: any) {
      logger.error("[SelfStudy] Background OCR processing failed", {
        noteId,
        error: error.message,
      });
      
      // Update note to mark as failed
      try {
        const note = await StudentNoteRepository.findByIdAndStudentId(
          noteId,
          userId
        );
        if (note) {
          note.isProcessed = false;
          note.extractedText = `OCR Failed: ${error.message}`;
          await StudentNoteRepository.save(note);

          // Emit socket event for failure
          const io = (global as any).io;
          if (io) {
            io.to(userId).emit('ocr:failed', {
              noteId,
              error: error.message,
            });
          }
        }
      } catch (updateError) {
        logger.error("[SelfStudy] Failed to update note with error", {
          noteId,
          error: updateError,
        });
      }
    }
  }

  /**
   * Process OCR on a note
   */
  async processOcr(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const { noteId } = req.params;

      // Validate noteId is a string
      if (!noteId || typeof noteId !== "string") {
        res.status(400).json({ success: false, message: "Invalid note ID" });
        return;
      }

      // Find note
      const note = await StudentNoteRepository.findByIdAndStudentId(
        noteId,
        userId
      );

      if (!note) {
        res.status(404).json({ success: false, message: "Note not found" });
        return;
      }

      // Check if already processed
      if (note.isProcessed && note.extractedText) {
        res.status(200).json({
          success: true,
          message: "Note already processed",
          data: { extractedText: note.extractedText },
        });
        return;
      }

      // Extract text using OCR
      logger.info(`[SelfStudy] Starting OCR processing`, {
        noteId: note.id,
        filePath: note.filePath,
      });

      const extractedText = await OcrService.extractTextFromFile(
        note.filePath,
        note.mimeType,
        note.id // Pass noteId for hash caching
      );

      // Update note with extracted text
      note.extractedText = extractedText;
      note.isProcessed = true;
      await StudentNoteRepository.save(note);

      logger.info(`[SelfStudy] OCR processing completed`, {
        noteId: note.id,
        textLength: extractedText.length,
      });

      res.status(200).json({
        success: true,
        message: "Text extracted successfully",
        data: { extractedText },
      });
    } catch (error: any) {
      logger.error("[SelfStudy] OCR processing failed", {
        error: error.message,
      });
      res.status(500).json({
        success: false,
        message: "Failed to extract text",
        error: error.message,
      });
    }
  }

  /**
   * Get all notes for the current student
   */
  async getMyNotes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const notes = await StudentNoteRepository.findByStudentId(userId);

      res.status(200).json({
        success: true,
        data: notes,
      });
    } catch (error: any) {
      logger.error("[SelfStudy] Get notes failed", { error: error.message });
      res.status(500).json({
        success: false,
        message: "Failed to fetch notes",
        error: error.message,
      });
    }
  }

  /**
   * Get a single note by ID
   */
  async getNoteById(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const { noteId } = req.params;

      // Validate noteId is a string
      if (!noteId || typeof noteId !== "string") {
        res.status(400).json({ success: false, message: "Invalid note ID" });
        return;
      }

      const note = await StudentNoteRepository.findByIdAndStudentId(
        noteId,
        userId
      );

      if (!note) {
        res.status(404).json({ success: false, message: "Note not found" });
        return;
      }

      res.status(200).json({
        success: true,
        data: note,
      });
    } catch (error: any) {
      logger.error("[SelfStudy] Get note failed", { error: error.message });
      res.status(500).json({
        success: false,
        message: "Failed to fetch note",
        error: error.message,
      });
    }
  }

  /**
   * Update extracted text (allow editing)
   */
  async updateExtractedText(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const { noteId } = req.params;
      const { extractedText } = req.body;

      // Validate noteId is a string
      if (!noteId || typeof noteId !== "string") {
        res.status(400).json({ success: false, message: "Invalid note ID" });
        return;
      }

      if (!extractedText) {
        res
          .status(400)
          .json({ success: false, message: "Extracted text is required" });
        return;
      }

      const note = await StudentNoteRepository.findByIdAndStudentId(
        noteId,
        userId
      );

      if (!note) {
        res.status(404).json({ success: false, message: "Note not found" });
        return;
      }

      note.extractedText = extractedText;
      await StudentNoteRepository.save(note);

      res.status(200).json({
        success: true,
        message: "Text updated successfully",
        data: note,
      });
    } catch (error: any) {
      logger.error("[SelfStudy] Update text failed", { error: error.message });
      res.status(500).json({
        success: false,
        message: "Failed to update text",
        error: error.message,
      });
    }
  }

  /**
   * Delete a note
   */
  async deleteNote(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const { noteId } = req.params;

      // Validate noteId is a string
      if (!noteId || typeof noteId !== "string") {
        res.status(400).json({ success: false, message: "Invalid note ID" });
        return;
      }

      const note = await StudentNoteRepository.findByIdAndStudentId(
        noteId,
        userId
      );

      if (!note) {
        res.status(404).json({ success: false, message: "Note not found" });
        return;
      }

      // Delete file from filesystem
      try {
        if (fs.existsSync(note.filePath)) {
          fs.unlinkSync(note.filePath);
        }
      } catch (fileError) {
        logger.warn("[SelfStudy] Failed to delete file", {
          filePath: note.filePath,
        });
      }

      // Delete from database
      await StudentNoteRepository.deleteByIdAndStudentId(noteId, userId);

      logger.info(`[SelfStudy] Note deleted`, { noteId, studentId: userId });

      res.status(200).json({
        success: true,
        message: "Note deleted successfully",
      });
    } catch (error: any) {
      logger.error("[SelfStudy] Delete note failed", { error: error.message });
      res.status(500).json({
        success: false,
        message: "Failed to delete note",
        error: error.message,
      });
    }
  }

  /**
   * Get original file (serve the uploaded image/PDF)
   */
  async getFile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({ success: false, message: "Unauthorized" });
        return;
      }

      const { noteId } = req.params;

      // Validate noteId is a string
      if (!noteId || typeof noteId !== "string") {
        res.status(400).json({ success: false, message: "Invalid note ID" });
        return;
      }

      const note = await StudentNoteRepository.findByIdAndStudentId(
        noteId,
        userId
      );

      if (!note) {
        res.status(404).json({ success: false, message: "Note not found" });
        return;
      }

      // Check if file path exists and file exists
      if (!note.filePath || note.filePath === '' || !fs.existsSync(note.filePath)) {
        // File has been cleaned up - return message with extracted text
        res.status(410).json({ 
          success: false, 
          message: "Original file has been deleted after OCR processing. Extracted text is still available.",
          extractedText: note.extractedText,
          isProcessed: note.isProcessed
        });
        return;
      }

      // Set appropriate headers
      res.setHeader("Content-Type", note.mimeType);
      res.setHeader("Content-Disposition", `inline; filename="${note.originalFilename}"`);

      // Stream the file
      const fileStream = fs.createReadStream(note.filePath);
      fileStream.pipe(res);

      logger.info(`[SelfStudy] File served`, { noteId, studentId: userId });
    } catch (error: any) {
      logger.error("[SelfStudy] Get file failed", { error: error.message });
      res.status(500).json({
        success: false,
        message: "Failed to retrieve file",
        error: error.message,
      });
    }
  }
}

export default new SelfStudyController();
