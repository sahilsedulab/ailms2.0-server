import cron from 'node-cron';
import { ChallengeRepository } from '../repositories/ChallengeRepository';

const challengeRepo = new ChallengeRepository();

// Run every hour
cron.schedule('0 * * * *', async () => {
  console.log('Running cleanup for expired challenges...');
  const count = await challengeRepo.markExpiredChallenges(24); // 24 hours
  if(count > 0) console.log(`Expired ${count} challenges.`);
});