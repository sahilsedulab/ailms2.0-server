import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { StudentOdysseyProgress } from "../entities/StudentOdysseyProgress";
import { QuestPath } from "../entities/QuestPath";

export class OdysseyRepository {
    private progressRepo: Repository<StudentOdysseyProgress>;
    private pathRepo: Repository<QuestPath>;

    constructor() {
        this.progressRepo = AppDataSource.getRepository(StudentOdysseyProgress);
        this.pathRepo = AppDataSource.getRepository(QuestPath);
    }

    async getProgress(studentProfileId: string, subjectName: string) {
        return await this.progressRepo.findOne({
            where: { studentProfileId, subjectName },
            relations: ["currentQuestPath"]
        });
    }

    async createProgress(data: Partial<StudentOdysseyProgress>) {
        const progress = this.progressRepo.create(data);
        return await this.progressRepo.save(progress);
    }

    async findPathsBySubject(subjectName: string) {
        return await this.pathRepo.find({
            where: { subjectName },
            order: { order: "ASC" }
        });
    }

    async getTemplatePaths() {
        return await this.pathRepo.find({
            where: { isTemplate: 1 },
            order: { order: "ASC" }
        });
    }

    // Achievement-related methods
    async getUserGameCount(userId: string): Promise<number> {
        // Count how many games/odysseys the user has started
        return await this.progressRepo.count({
            where: { studentProfileId: userId }
        });
    }

    async getUserCompletedGamesCount(userId: string): Promise<number> {
        // Count completed games (where status is 'COMPLETED')
        return await this.progressRepo.count({
            where: { 
                studentProfileId: userId,
                status: 'COMPLETED'
            }
        });
    }

    async getUserCompletedChaptersCount(userId: string): Promise<number> {
        // Count total chapters completed by user across all subjects
        // A chapter is considered completed when the user has progressed past it
        // We calculate this by looking at the current chapter order for each subject
        
        const progresses = await this.progressRepo.find({
            where: { studentProfileId: userId },
            relations: ['currentQuestPath']
        });

        let totalChaptersCompleted = 0;
        
        for (const progress of progresses) {
            if (progress.currentQuestPath) {
                // If user is on chapter N, they have completed N-1 chapters
                // If status is BOSS_READY, they completed all 5 chapters
                // If status is COMPLETED, they completed all 5 chapters + boss
                if (progress.status === 'BOSS_READY' || progress.status === 'COMPLETED') {
                    totalChaptersCompleted += 5; // All 5 chapters completed
                } else {
                    // User is on chapter N, so they completed N-1 chapters
                    const currentChapterOrder = progress.currentQuestPath.order || 1;
                    totalChaptersCompleted += Math.max(0, currentChapterOrder - 1);
                }
            }
        }
        
        return totalChaptersCompleted;
    }

    async getUserBossesDefeatedCount(userId: string): Promise<number> {
        // Count bosses defeated by counting completed odysseys
        // If status is 'COMPLETED', it means the boss was defeated
        return await this.progressRepo.count({
            where: { 
                studentProfileId: userId,
                status: 'COMPLETED'
            }
        });
    }

    async getGameEngagementCount(gameId: string): Promise<number> {
        // Count engagement by counting how many students are playing this specific quest path
        const engagementCount = await this.progressRepo.count({
            where: { currentQuestPathId: gameId }
        });
        return engagementCount;
    }

    async getUserTotalExperiencePoints(userId: string): Promise<number> {
        // Get total experience points across all games for this user
        const result = await this.progressRepo
            .createQueryBuilder('progress')
            .select('SUM(progress.experiencePoints)', 'totalXP')
            .where('progress.studentProfileId = :userId', { userId })
            .getRawOne();
        
        return parseInt(result.totalXP) || 0;
    }
}