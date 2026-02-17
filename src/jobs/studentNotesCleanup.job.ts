import * as cron from 'node-cron';
import { StudentNoteRepository } from '../repositories/StudentNoteRepository';
import logger from '../utils/logger';
import * as fs from 'fs';

/**
 * Cleanup job for student notes
 * Deletes physical files after OCR is complete and a certain time has passed
 * Keeps the extracted text in database for reference
 */
class StudentNotesCleanupJob {
  private job: cron.ScheduledTask | null = null;

  /**
   * Start the cleanup job
   * Runs every hour to check for files and records to delete
   */
  start() {
    // Run every hour
    this.job = cron.schedule('0 * * * *', async () => {
      await this.cleanupOldFiles();
    });

    logger.info('[StudentNotesCleanup] Cleanup job started - runs every hour');
  }

  /**
   * Stop the cleanup job
   */
  stop() {
    if (this.job) {
      this.job.stop();
      logger.info('[StudentNotesCleanup] Cleanup job stopped');
    }
  }

  /**
   * Clean up old processed files and database records
   * Deletes both physical files AND database records that are:
   * 1. Processed (OCR complete)
   * 2. Older than 24 hours
   */
  private async cleanupOldFiles() {
    try {
      logger.info('[StudentNotesCleanup] Starting cleanup of old student notes (files + database records)');

      // Delete notes older than 24 hours
      const cleanupHours = 24;
      const cutoffDate = new Date();
      cutoffDate.setTime(cutoffDate.getTime() - (cleanupHours * 60 * 60 * 1000));

      // Find all processed notes older than cutoff date
      const oldNotes = await StudentNoteRepository.createQueryBuilder('note')
        .where('note.isProcessed = :isProcessed', { isProcessed: true })
        .andWhere('note.createdAt < :cutoffDate', { cutoffDate })
        .getMany();

      logger.info(`[StudentNotesCleanup] Found ${oldNotes.length} notes to delete completely (older than ${cleanupHours} hours)`);

      let filesDeleted = 0;
      let recordsDeleted = 0;
      let errorCount = 0;

      for (const note of oldNotes) {
        try {
          // Step 1: Delete physical file if it exists
          if (note.filePath && note.filePath !== '' && fs.existsSync(note.filePath)) {
            fs.unlinkSync(note.filePath);
            filesDeleted++;
            
            const ageHours = Math.round((Date.now() - note.createdAt.getTime()) / (1000 * 60 * 60));
            logger.debug(`[StudentNotesCleanup] Deleted file: ${note.filePath}`, {
              noteId: note.id,
              filename: note.originalFilename,
              age: `${ageHours} hours`
            });
          }

          // Step 2: Delete database record completely
          await StudentNoteRepository.delete(note.id);
          recordsDeleted++;
        
          logger.debug(`[StudentNotesCleanup] Deleted database record`, {
            noteId: note.id,
            filename: note.originalFilename,
            studentId: note.studentId
          });

        } catch (error: any) {
          errorCount++;
          logger.error(`[StudentNotesCleanup] Failed to delete note: ${note.id}`, {
            error: error.message,
            noteId: note.id,
            filePath: note.filePath
          });
        }
      }

      logger.info(`[StudentNotesCleanup] Cleanup complete`, {
        totalFound: oldNotes.length,
        filesDeleted: filesDeleted,
        recordsDeleted: recordsDeleted,
        errors: errorCount,
        cleanupThreshold: `${cleanupHours} hours`
      });

    } catch (error: any) {
      logger.error('[StudentNotesCleanup] Cleanup job failed', {
        error: error.message,
        stack: error.stack
      });
    }
  }

  /**
   * Run cleanup immediately (for testing or manual trigger)
   */
  async runNow() {
    logger.info('[StudentNotesCleanup] Manual cleanup triggered');
    await this.cleanupOldFiles();
  }
}

export default new StudentNotesCleanupJob();
