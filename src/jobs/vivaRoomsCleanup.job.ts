import cron from 'node-cron';
import AppDataSource from '../ormconfig';
import { Viva, VivaStatus } from '../entities/Viva';

export const vivaRoomsCleanupJob = () => {
  // Runs every day at 12:00 AM
  cron.schedule('0 0 * * *', async () => {
    try {
      const vivaRepo = AppDataSource.getRepository(Viva);

      const now = new Date();

      const result = await vivaRepo
        .createQueryBuilder()
        .delete()
        .from(Viva)
        .where('expiresAt <= :now', { now })
        .andWhere('status = :status', { status: VivaStatus.EXPIRED })
        .execute();

      console.log(
        `🧹 Viva cleanup done | Deleted rooms: ${result.affected ?? 0}`
      );
    } catch (error) {
      console.error('❌ Viva cleanup job failed:', error);
    }
  });
};
