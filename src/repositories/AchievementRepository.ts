import { Repository } from 'typeorm';
import { Achievement } from '../entities/Achievement';
import { AchievementTrigger } from '../types/achievement.types';
import AppDataSource from '../ormconfig';
import logger from '../utils/logger';

export class AchievementRepository {
  private repository: Repository<Achievement>;

  constructor() {
    this.repository = AppDataSource.getRepository(Achievement);
  }

  async create(achievement: Partial<Achievement>): Promise<Achievement> {
    const newAchievement = this.repository.create(achievement);
    return await this.repository.save(newAchievement);
  }

  async findById(id: number): Promise<Achievement | null> {
    return await this.repository.findOne({ where: { id } });
  }

  async findByTrigger(trigger: AchievementTrigger): Promise<Achievement[]> {
    return await this.repository.find({
      where: { 
        triggerType: trigger,
        isActive: true
      },
      order: { createdAt: 'ASC' }
    });
  }

  async findAll(): Promise<Achievement[]> {
    return await this.repository.find({
      order: { createdAt: 'DESC' }
    });
  }

  async findActive(): Promise<Achievement[]> {
    return await this.repository.find({
      where: { isActive: true },
      order: { createdAt: 'DESC' }
    });
  }

  async update(id: number, updates: Partial<Achievement>): Promise<Achievement | null> {
    await this.repository.update(id, updates);
    return await this.findById(id);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async toggleActive(id: number): Promise<Achievement | null> {
    const achievement = await this.findById(id);
    if (!achievement) return null;
    
    achievement.isActive = !achievement.isActive;
    return await this.repository.save(achievement);
  }

  async getAchievementStats(): Promise<{
    total: number;
    active: number;
    byTrigger: { trigger: string; count: number }[];
    byRarity: { rarity: string; count: number }[];
  }> {
    const [total, active, byTrigger, byRarity] = await Promise.all([
      this.repository.count(),
      this.repository.count({ where: { isActive: true } }),
      this.repository
        .createQueryBuilder('achievement')
        .select('achievement.triggerType', 'trigger')
        .addSelect('COUNT(*)', 'count')
        .groupBy('achievement.triggerType')
        .getRawMany(),
      this.repository
        .createQueryBuilder('achievement')
        .select('achievement.rarity', 'rarity')
        .addSelect('COUNT(*)', 'count')
        .groupBy('achievement.rarity')
        .getRawMany()
    ]);

    return {
      total,
      active,
      byTrigger: byTrigger.map(item => ({
        trigger: item.trigger,
        count: parseInt(item.count)
      })),
      byRarity: byRarity.map(item => ({
        rarity: item.rarity,
        count: parseInt(item.count)
      }))
    };
  }
}

export default new AchievementRepository();