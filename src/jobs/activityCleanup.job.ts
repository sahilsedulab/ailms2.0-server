import cron from 'node-cron';
import { ActivityService } from '../services/ActivityService';
import logger from '../utils/logger';

const activityService = new ActivityService();

/**
 * Cron job to delete activities older than 30 days
 * DISABLED: Activities are now kept permanently for "My Activity" section
 * This function is kept for backward compatibility but does nothing
 */
export const startActivityCleanupJob = (): void => {
    // Activity cleanup is now disabled - activities are kept permanently
    logger.info('Activity cleanup job is DISABLED. Activities are kept permanently for "My Activity" section.');
    
    // Uncomment below to re-enable auto-deletion if needed in the future
    /*
    cron.schedule('0 2 * * *', async () => {
        logger.info('Starting activity cleanup job...');
        
        try {
            const deletedCount = await activityService.deleteOldActivities(30);
            logger.info(`Activity cleanup job completed. Deleted ${deletedCount} old activities.`);
        } catch (error) {
            logger.error('Activity cleanup job failed:', error);
        }
    });

    logger.info('Activity cleanup job scheduled (runs daily at 2:00 AM)');
    */
};
