import { Repository } from 'typeorm';
import { AiTokenUsage } from '../entities/AiTokenUsage';
import AppDataSource from '../ormconfig';
import logger from '../utils/logger';

export class AiTokenUsageRepository {
  private repository: Repository<AiTokenUsage>;

  constructor() {
    this.repository = AppDataSource.getRepository(AiTokenUsage);
  }

  /**
   * Helper method to safely parse token values that might come as strings from bigint columns
   */
  private parseTokenValue(value: any): number {
    if (!value) return 0;
    
    if (typeof value === 'string') {
      const parsed = parseInt(value, 10);
      if (isNaN(parsed)) {
        logger.warn('[AiTokenUsageRepository] Invalid token value from database', { value });
        return 0;
      }
      return parsed;
    }
    
    return Number(value) || 0;
  }

  async create(tokenUsage: Partial<AiTokenUsage>): Promise<AiTokenUsage> {
    const newTokenUsage = this.repository.create(tokenUsage);
    return await this.repository.save(newTokenUsage);
  }

  /**
   * Create or update token usage for the same user/feature/date
   * If a record exists for the same user, feature, and date, append tokens and increment usage count
   * Otherwise, create a new record
   */
  async createOrAppend(tokenUsage: Partial<AiTokenUsage>): Promise<AiTokenUsage> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // DEBUGGING: Log the input values
    logger.info('[AiTokenUsageRepository] createOrAppend called', {
      userId: tokenUsage.userId,
      feature: tokenUsage.feature,
      tokensUsed: tokenUsage.tokensUsed,
      tokensUsedType: typeof tokenUsage.tokensUsed,
      isFinite: Number.isFinite(tokenUsage.tokensUsed),
      isInteger: Number.isInteger(tokenUsage.tokensUsed)
    });

    // Validate token count before database operations
    if (!tokenUsage.tokensUsed || typeof tokenUsage.tokensUsed !== 'number' || !Number.isFinite(tokenUsage.tokensUsed) || tokenUsage.tokensUsed <= 0) {
      logger.error('[AiTokenUsageRepository] Invalid token count, skipping database operation', {
        tokensUsed: tokenUsage.tokensUsed,
        type: typeof tokenUsage.tokensUsed,
        isFinite: Number.isFinite(tokenUsage.tokensUsed)
      });
      throw new Error(`Invalid token count: ${tokenUsage.tokensUsed}`);
    }

    // Ensure it's a safe integer for database storage (bigint can handle large numbers but JS has limits)
    const safeTokens = Math.floor(Math.abs(tokenUsage.tokensUsed));
    
    if (safeTokens !== tokenUsage.tokensUsed) {
      logger.warn('[AiTokenUsageRepository] Token count adjusted to safe integer', {
        original: tokenUsage.tokensUsed,
        adjusted: safeTokens
      });
    }

    // Check if a record exists for the same user, feature, and date
    const existingRecord = await this.repository
      .createQueryBuilder('atu')
      .where('atu.userId = :userId', { userId: tokenUsage.userId })
      .andWhere('atu.feature = :feature', { feature: tokenUsage.feature })
      .andWhere('atu.createdAt >= :today', { today })
      .andWhere('atu.createdAt < :tomorrow', { tomorrow })
      .getOne();

    if (existingRecord) {
      // Append tokens to existing record and increment usage count
      const oldTokens = existingRecord.tokensUsed;
      const oldUsageCount = existingRecord.usageCount || 0;
      existingRecord.tokensUsed += safeTokens;
      existingRecord.usageCount = oldUsageCount + 1;
      
      logger.info('[AiTokenUsageRepository] Appending tokens and incrementing usage count', {
        recordId: existingRecord.id,
        oldTokens,
        addingTokens: safeTokens,
        newTotal: existingRecord.tokensUsed,
        oldUsageCount,
        newUsageCount: existingRecord.usageCount
      });
      
      return await this.repository.save(existingRecord);
    } else {
      // Create new record with usage count = 1
      const newTokenUsage = this.repository.create({
        ...tokenUsage,
        tokensUsed: safeTokens,
        usageCount: 1
      });
      
      logger.info('[AiTokenUsageRepository] Creating new token usage record', {
        userId: newTokenUsage.userId,
        feature: newTokenUsage.feature,
        tokensUsed: newTokenUsage.tokensUsed,
        usageCount: newTokenUsage.usageCount
      });
      
      return await this.repository.save(newTokenUsage);
    }
  }

  async findByUserId(userId: string): Promise<AiTokenUsage[]> {
    return await this.repository.find({
      where: { userId },
      order: { createdAt: 'DESC' }
    });
  }

  async findByUserIdAndFeature(userId: string, feature: string): Promise<AiTokenUsage[]> {
    return await this.repository.find({
      where: { userId, feature },
      order: { createdAt: 'DESC' }
    });
  }

  async getTotalTokensByUser(userId: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('SUM(atu.tokensUsed)', 'total')
      .where('atu.userId = :userId', { userId })
      .getRawOne();
    
    const total = result?.total;
    if (!total) return 0;
    
    // Handle bigint values that might come as strings
    if (typeof total === 'string') {
      const parsed = parseInt(total, 10);
      if (isNaN(parsed)) {
        logger.warn('[AiTokenUsageRepository] Invalid total tokens value from database', { total, userId });
        return 0;
      }
      return parsed;
    }
    
    return Number(total) || 0;
  }

  async getTotalTokensByUserAndFeature(userId: string, feature: string): Promise<number> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('SUM(atu.tokensUsed)', 'total')
      .where('atu.userId = :userId', { userId })
      .andWhere('atu.feature = :feature', { feature })
      .getRawOne();
    
    const total = result?.total;
    if (!total) return 0;
    
    // Handle bigint values that might come as strings
    if (typeof total === 'string') {
      const parsed = parseInt(total, 10);
      if (isNaN(parsed)) {
        logger.warn('[AiTokenUsageRepository] Invalid total tokens value from database', { total, userId, feature });
        return 0;
      }
      return parsed;
    }
    
    return Number(total) || 0;
  }

  // Analytics methods for dashboard
  async getTopUsersByTokenCount(limit: number = 10): Promise<Array<{userId: string, userType: string, totalTokens: number}>> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('atu.userId', 'userId')
      .addSelect('atu.userType', 'userType')
      .addSelect('SUM(atu.tokensUsed)', 'totalTokens')
      .groupBy('atu.userId')
      .addGroupBy('atu.userType')
      .orderBy('totalTokens', 'DESC')
      .limit(limit)
      .getRawMany();
    
    return result.map(row => ({
      userId: row.userId,
      userType: row.userType,
      totalTokens: this.parseTokenValue(row.totalTokens)
    }));
  }

  async getTokenUsageByFeature(): Promise<Array<{feature: string, totalTokens: number, userCount: number}>> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('atu.feature', 'feature')
      .addSelect('SUM(atu.tokensUsed)', 'totalTokens')
      .addSelect('COUNT(DISTINCT atu.userId)', 'userCount')
      .groupBy('atu.feature')
      .orderBy('totalTokens', 'DESC')
      .getRawMany();
    
    return result.map(row => ({
      feature: row.feature,
      totalTokens: this.parseTokenValue(row.totalTokens),
      userCount: this.parseTokenValue(row.userCount)
    }));
  }

  async getTokenUsageByUserAndFeature(userId?: string): Promise<Array<{userId: string, userType: string, feature: string, totalTokens: number, usageCount: number}>> {
    let query = this.repository
      .createQueryBuilder('atu')
      .select('atu.userId', 'userId')
      .addSelect('atu.userType', 'userType')
      .addSelect('atu.feature', 'feature')
      .addSelect('SUM(atu.tokensUsed)', 'totalTokens')
      .addSelect('SUM(COALESCE(atu.usageCount, 0))', 'usageCount') // Handle NULL values
      .groupBy('atu.userId')
      .addGroupBy('atu.userType')
      .addGroupBy('atu.feature')
      .orderBy('totalTokens', 'DESC');

    if (userId) {
      query = query.where('atu.userId = :userId', { userId });
    }

    const result = await query.getRawMany();
    
    return result.map(row => ({
      userId: row.userId,
      userType: row.userType,
      feature: row.feature,
      totalTokens: this.parseTokenValue(row.totalTokens),
      usageCount: this.parseTokenValue(row.usageCount)
    }));
  }

  async getTopUsersByFeature(feature: string, limit: number = 10): Promise<Array<{userId: string, userType: string, totalTokens: number, usageCount: number}>> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('atu.userId', 'userId')
      .addSelect('atu.userType', 'userType')
      .addSelect('SUM(atu.tokensUsed)', 'totalTokens')
      .addSelect('SUM(COALESCE(atu.usageCount, 0))', 'usageCount') // Handle NULL values
      .where('atu.feature = :feature', { feature })
      .groupBy('atu.userId')
      .addGroupBy('atu.userType')
      .orderBy('totalTokens', 'DESC')
      .limit(limit)
      .getRawMany();
    
    return result.map(row => ({
      userId: row.userId,
      userType: row.userType,
      totalTokens: this.parseTokenValue(row.totalTokens),
      usageCount: this.parseTokenValue(row.usageCount)
    }));
  }

  async getOverallStats(): Promise<{
    totalTokens: number,
    totalUsers: number,
    totalUsages: number,
    averageTokensPerUser: number,
    averageTokensPerUsage: number
  }> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('SUM(atu.tokensUsed)', 'totalTokens')
      .addSelect('COUNT(DISTINCT atu.userId)', 'totalUsers')
      .addSelect('SUM(COALESCE(atu.usageCount, 0))', 'totalUsages') // Handle NULL values
      .getRawOne();
    
    const totalTokens = this.parseTokenValue(result?.totalTokens);
    const totalUsers = this.parseTokenValue(result?.totalUsers);
    const totalUsages = this.parseTokenValue(result?.totalUsages);
    
    return {
      totalTokens,
      totalUsers,
      totalUsages,
      averageTokensPerUser: totalUsers > 0 ? Math.round(totalTokens / totalUsers) : 0,
      averageTokensPerUsage: totalUsages > 0 ? Math.round(totalTokens / totalUsages) : 0
    };
  }

  async getTokenUsageByDateRange(startDate: Date, endDate: Date): Promise<Array<{date: string, totalTokens: number, usageCount: number}>> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('DATE(atu.createdAt)', 'date')
      .addSelect('SUM(atu.tokensUsed)', 'totalTokens')
      .addSelect('SUM(COALESCE(atu.usageCount, 0))', 'usageCount') // Handle NULL values
      .where('atu.createdAt >= :startDate', { startDate })
      .andWhere('atu.createdAt <= :endDate', { endDate })
      .groupBy('DATE(atu.createdAt)')
      .orderBy('date', 'ASC')
      .getRawMany();
    
    return result.map(row => ({
      date: row.date,
      totalTokens: this.parseTokenValue(row.totalTokens),
      usageCount: this.parseTokenValue(row.usageCount)
    }));
  }

  async getUserTypeStats(): Promise<Array<{userType: string, totalTokens: number, userCount: number, averageTokensPerUser: number}>> {
    const result = await this.repository
      .createQueryBuilder('atu')
      .select('atu.userType', 'userType')
      .addSelect('SUM(atu.tokensUsed)', 'totalTokens')
      .addSelect('COUNT(DISTINCT atu.userId)', 'userCount')
      .groupBy('atu.userType')
      .orderBy('totalTokens', 'DESC')
      .getRawMany();
    
    return result.map(row => {
      const totalTokens = this.parseTokenValue(row.totalTokens);
      const userCount = this.parseTokenValue(row.userCount);
      
      return {
        userType: row.userType,
        totalTokens,
        userCount,
        averageTokensPerUser: userCount > 0 ? Math.round(totalTokens / userCount) : 0
      };
    });
  }
}

export default new AiTokenUsageRepository();