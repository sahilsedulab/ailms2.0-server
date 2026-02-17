// src/jobs/storyCleanup.job.ts
import cron from "node-cron";
import { Story } from "../entities/Story";
import AppDataSource from "../ormconfig";

export const storyCleanupJob = () => {
  cron.schedule("*/30 * * * *", async () => {
    // runs every 30 minutes
    const repo = AppDataSource.getRepository(Story);

    await repo
      .createQueryBuilder()
      .delete()
      .from(Story)
      .where("expiresAt <= :now", { now: new Date() })
      .execute();

    console.log("🧹 Expired stories cleaned");
  });
};
