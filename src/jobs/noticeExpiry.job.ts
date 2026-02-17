import cron from "node-cron";
import logger from "../utils/logger";
import { NoticeRepository } from "../repositories/NoticeRepository";

const noticeRepository = new NoticeRepository();

/**
 * ⏰ Runs every midnight 12AM
 */
export const noticeExpiryCron = () => {
  cron.schedule("0 0 * * *", async () => {
    try {
      const deletedCount = await noticeRepository.deleteExpiredNotices();

      if (deletedCount > 0) {
        logger.info(
          `🗑️ ${deletedCount} expired notices deleted`
        );
      }
    } catch (error) {
      logger.error("❌ Error deleting expired notices", error);
    }
  });
};
