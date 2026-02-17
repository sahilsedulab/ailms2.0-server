import { StudyPlan, StudyPlanStatus } from '../entities/StudyPlan';
import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';

export class StudyPlanRepository {
    private repository: Repository<StudyPlan>;

    constructor() {
        this.repository = AppDataSource.getRepository(StudyPlan);
    }

    /**
     * Create a new study plan
     */
    async create(planData: Partial<StudyPlan>): Promise<StudyPlan> {
        const plan = this.repository.create(planData);
        return await this.repository.save(plan);
    }

    /**
     * Find study plan by ID
     */
    async findById(id: string): Promise<StudyPlan | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ['user']
        });
    }

    /**
     * Find all study plans for a user
     */
    async findByUserId(userId: string): Promise<StudyPlan[]> {
        return await this.repository.find({
            where: { userId },
            order: { createdAt: 'DESC' }
        });
    }

    /**
     * Find active study plan for a user
     */
    async findActiveByUserId(userId: string): Promise<StudyPlan | null> {
        return await this.repository.findOne({
            where: { 
                userId,
                status: StudyPlanStatus.ACTIVE
            },
            order: { createdAt: 'DESC' }
        });
    }

    /**
     * Find study plans by status
     */
    async findByStatus(userId: string, status: StudyPlanStatus): Promise<StudyPlan[]> {
        return await this.repository.find({
            where: { userId, status },
            order: { createdAt: 'DESC' }
        });
    }

    /**
     * Update study plan
     */
    async update(id: string, updates: Partial<StudyPlan>): Promise<StudyPlan | null> {
        await this.repository.update(id, updates);
        return await this.findById(id);
    }

    /**
     * Update progress
     */
    async updateProgress(id: string, completedWeeks: number, overallProgress: number): Promise<void> {
        await this.repository.update(id, {
            completedWeeks,
            overallProgress
        });
    }

    /**
     * Archive old active plans when creating a new one
     */
    async archiveActivePlans(userId: string): Promise<void> {
        await this.repository.update(
            { userId, status: StudyPlanStatus.ACTIVE },
            { status: StudyPlanStatus.ARCHIVED }
        );
    }

    /**
     * Delete study plan
     */
    async delete(id: string): Promise<void> {
        await this.repository.delete(id);
    }

    /**
     * Get study plan statistics for a user
     */
    async getStatistics(userId: string): Promise<{
        total: number;
        active: number;
        completed: number;
        archived: number;
        averageProgress: number;
    }> {
        const plans = await this.findByUserId(userId);
        
        const stats = {
            total: plans.length,
            active: plans.filter(p => p.status === StudyPlanStatus.ACTIVE).length,
            completed: plans.filter(p => p.status === StudyPlanStatus.COMPLETED).length,
            archived: plans.filter(p => p.status === StudyPlanStatus.ARCHIVED).length,
            averageProgress: 0
        };

        if (plans.length > 0) {
            const totalProgress = plans.reduce((sum, plan) => sum + Number(plan.overallProgress), 0);
            stats.averageProgress = Math.round(totalProgress / plans.length);
        }

        return stats;
    }

    /**
     * Find plans by department and semester (for analytics)
     */
    async findByDepartmentAndSemester(departmentId: string, semester: string): Promise<StudyPlan[]> {
        return await this.repository.find({
            where: { departmentId, semester },
            order: { createdAt: 'DESC' }
        });
    }
}
