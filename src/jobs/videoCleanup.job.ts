import cron from "node-cron";
import fs from "fs";
import path from "path";
import { getUploadSubDir } from "../utils/uploadPaths";

const ONE_HOUR = 60 * 60 * 1000; // 1 hour in ms

export const youtubeCleanupJob = () => {

  cron.schedule("0 * * * *", async () => {
    try {
      const UPLOAD_DIR = getUploadSubDir("youtube-videos");
      
      if (!fs.existsSync(UPLOAD_DIR)) return;

      const files = fs.readdirSync(UPLOAD_DIR);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(UPLOAD_DIR, file);
        const stats = fs.statSync(filePath);

        // seeing file is existing after 1 hour time.
        if ( stats.isFile() && now - stats.mtimeMs > ONE_HOUR) {
          fs.unlinkSync(filePath);
          console.log(`🗑️ Deleted old video file: ${file}`);
        }
      }
    } catch (error) {
      console.error("❌ YouTube cleanup job failed:", error);
    }
  });
};
