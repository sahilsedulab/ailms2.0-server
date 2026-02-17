import cron from "node-cron";
import logger from "../utils/logger";
import { LectureRepository } from "../repositories/LectureRepository";

const lectureRepository = new LectureRepository();

/**
 * ⏰ Runs every night at 12:00 AM
 */
export const onlineLectureExpiryCron = () => {
  cron.schedule("0 0 * * *", async () => {
    try {
      const deletedCount = await lectureRepository.deleteExpiredLectures();

      if (deletedCount > 0) {
        logger.info(
          `🗑️ ${deletedCount} expired online lectures deleted`
        );
      } else {
        logger.info("✅ No expired online lectures found");
      }
    } catch (error) {
      logger.error("❌ Error deleting expired online lectures", error);
    }
  });
};
