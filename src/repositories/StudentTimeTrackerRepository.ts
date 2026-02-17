import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { StudentTimeTracking } from '../entities/StudentTimeTracker';
import { StudentTimeTrack, FeatureCode } from '../types/studentFeature.type';

export interface TimeSpentSummary {
    feature: string;
    totalTimeSpent: string;
    activeDays: string;
    avgTimePerDay: string;
    lastActiveDate: string;
}

export class StudentTimeTrackingRepository {
    private repository: Repository<StudentTimeTracking>;

    constructor() {
        this.repository = AppDataSource.getRepository(StudentTimeTracking);
    }

    async updateTimeSpent(timeTrackData: StudentTimeTrack): Promise<Number | null> {
        const { userId, feature, seconds } = timeTrackData;
        if (seconds <= 0) {
            return null;
        }

        const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

        try {
            // First, find the user by keycloakId
            const userRepository = AppDataSource.getRepository('User');
            const user = await userRepository.findOne({
                where: { keycloakId: userId }
            });

            if (!user) {
                throw new Error(`User with keycloakId ${userId} not found`);
            }

            // Check if record already exists for this user-feature combination
            let existingRecord = await this.repository.findOne({
                where: {
                    user: { id: user.id },
                    feature,
                },
            });

            if (existingRecord) {
                // Check if it's a new day - if so, reset the time
                if (existingRecord.trackedDate !== today) {
                    // New day - reset time and update date
                    existingRecord.timeSpent = seconds;
                    existingRecord.trackedDate = today;
                } else {
                    // Same day - accumulate time
                    existingRecord.timeSpent += seconds;
                }
                const savedRecord = await this.repository.save(existingRecord);
                return savedRecord.id;
            } else {
                // Create new record for this user-feature combination
                const newRecord = this.repository.create({
                    user: user,
                    feature,
                    trackedDate: today,
                    timeSpent: seconds
                });
                const savedRecord = await this.repository.save(newRecord);
                return savedRecord.id;
            }
        } catch (error) {
            console.error('Error in updateTimeSpent:', error);
            throw error;
        }
    }

    // Get all features time spent for a user (current day only)
    async getAllUserTimeSpent(userId: string): Promise<StudentTimeTracking[]> {
        const today = new Date().toISOString().slice(0, 10);
        
        return await this.repository.createQueryBuilder('timeTrack')
            .leftJoinAndSelect('timeTrack.user', 'user')
            .where('user.keycloakId = :userId', { userId })
            .andWhere('timeTrack.trackedDate = :today', { today })
            .orderBy('timeTrack.feature', 'ASC')
            .getMany();
    }

    // Get specific feature time spent for a user (current day only)
    async getSingleUserFeatureTimeSpent(userId: string, feature: FeatureCode): Promise<StudentTimeTracking[]> {
        const today = new Date().toISOString().slice(0, 10);
        
        return await this.repository.createQueryBuilder('timeTrack')
            .leftJoinAndSelect('timeTrack.user', 'user')
            .where('user.keycloakId = :userId', { userId })
            .andWhere('timeTrack.feature = :feature', { feature })
            .andWhere('timeTrack.trackedDate = :today', { today })
            .getMany();
    }

    // Get aggregated time spent summary (current day only)
    async getTimeSpentSummary(userId: string): Promise<TimeSpentSummary[]> {
        const today = new Date().toISOString().slice(0, 10);
        
        const query = `
            SELECT 
                timeTrack.feature,
                timeTrack.time_spent as totalTimeSpent,
                1 as activeDays,
                timeTrack.time_spent as avgTimePerDay,
                timeTrack.tracked_date as lastActiveDate
            FROM feature_time_tracking timeTrack
            INNER JOIN users user ON timeTrack.user_id = user.id
            WHERE user.keycloakId = ? AND timeTrack.tracked_date = ?
            ORDER BY totalTimeSpent DESC
        `;

        return await this.repository.query(query, [userId, today]);
    }
}