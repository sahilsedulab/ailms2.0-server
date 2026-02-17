import { Repository } from 'typeorm';
import { UserAchievement } from '../entities/UserAchievement';
import AppDataSource from '../ormconfig';
import logger from '../utils/logger';

export class UserAchievementRepository {
  private repository: Repository<UserAchievement>;

  constructor() {
    this.repository = AppDataSource.getRepository(UserAchievement);
  }

  async create(userAchievement: Partial<UserAchievement>): Promise<UserAchievement> {
    const newUserAchievement = this.repository.create(userAchievement);
    return await this.repository.save(newUserAchievement);
  }

  async findByUserId(userId: string): Promise<UserAchievement[]> {
    return await this.repository.find({
      where: { userId },
      relations: ['achievement'],
      order: { earnedAt: 'DESC' }
    });
  }

  async findByUserIdAndAchievementId(userId: string, achievementId: number): Promise<UserAchievement | null> {
    return await this.repository.findOne({
      where: { userId, achievementId },
      relations: ['achievement']
    });
  }

  async hasUserEarnedAchievement(userId: string, achievementId: number): Promise<boolean> {
    const count = await this.repository.count({
      where: { userId, achievementId }
    });
    return count > 0;
  }

  async getUserAchievementCount(userId: string): Promise<number> {
    return await this.repository.count({
      where: { userId }
    });
  }

  async getUserPointsTotal(userId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('ua')
      .leftJoin('ua.achievement', 'achievement')
      .select('SUM(achievement.points)', 'totalPoints')
      .where('ua.userId = :userId', { userId })
      .getRawOne();
    
    return parseInt(result?.totalPoints || '0');
  }

  async getRecentAchievements(userId: string, limit: number = 5): Promise<UserAchievement[]> {
    return await this.repository.find({
      where: { userId },
      relations: ['achievement'],
      order: { earnedAt: 'DESC' },
      take: limit
    });
  }

  async getUserAchievementsByRarity(userId: string): Promise<{
    rarity: string;
    count: number;
    totalPoints: number;
  }[]> {
    const result = await this.repository
      .createQueryBuilder('ua')
      .leftJoin('ua.achievement', 'achievement')
      .select('achievement.rarity', 'rarity')
      .addSelect('COUNT(*)', 'count')
      .addSelect('SUM(achievement.points)', 'totalPoints')
      .where('ua.userId = :userId', { userId })
      .groupBy('achievement.rarity')
      .getRawMany();

    return result.map(item => ({
      rarity: item.rarity,
      count: parseInt(item.count),
      totalPoints: parseInt(item.totalPoints || '0')
    }));
  }

  async getTopUsersByAchievements(limit: number = 10): Promise<{
    userId: string;
    achievementCount: number;
    totalPoints: number;
  }[]> {
    const result = await this.repository
      .createQueryBuilder('ua')
      .leftJoin('ua.achievement', 'achievement')
      .select('ua.userId', 'userId')
      .addSelect('COUNT(*)', 'achievementCount')
      .addSelect('SUM(achievement.points)', 'totalPoints')
      .groupBy('ua.userId')
      .orderBy('totalPoints', 'DESC')
      .addOrderBy('achievementCount', 'DESC')
      .limit(limit)
      .getRawMany();

    return result.map(item => ({
      userId: item.userId,
      achievementCount: parseInt(item.achievementCount),
      totalPoints: parseInt(item.totalPoints || '0')
    }));
  }

  async getAchievementEarnedCount(achievementId: number): Promise<number> {
    return await this.repository.count({
      where: { achievementId }
    });
  }

  async getMostEarnedAchievements(limit: number = 10): Promise<{
    achievementId: number;
    title: string;
    earnedCount: number;
  }[]> {
    const result = await this.repository
      .createQueryBuilder('ua')
      .leftJoin('ua.achievement', 'achievement')
      .select('ua.achievementId', 'achievementId')
      .addSelect('achievement.title', 'title')
      .addSelect('COUNT(*)', 'earnedCount')
      .groupBy('ua.achievementId')
      .addGroupBy('achievement.title')
      .orderBy('earnedCount', 'DESC')
      .limit(limit)
      .getRawMany();

    return result.map(item => ({
      achievementId: item.achievementId,
      title: item.title,
      earnedCount: parseInt(item.earnedCount)
    }));
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}

export default new UserAchievementRepository();