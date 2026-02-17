import { TournamentParticipant } from "../entities/TournamentParticipant";
import AppDataSource from "../ormconfig";

export const TournamentParticipantRepository = AppDataSource.getRepository(TournamentParticipant).extend({
    
    // Fetch a student's current progress in a specific tournament
    async getStudentProgress(tournamentId: string, studentProfileId: string) {
        return await this.findOne({
            where: { tournamentId, studentProfileId },
            relations: ['tournament']
        });
    },

    // Update coordinates and state in one query
    async updateProgress(participantId: string, progress: any, additionalScore: number = 0) {
        // Create a deep copy to ensure MySQL JSON column updates properly
        const progressCopy = JSON.parse(JSON.stringify(progress));
        
        return await this.createQueryBuilder()
            .update(TournamentParticipant)
            .set({ 
                progressState: progressCopy,
                score: () => `score + ${additionalScore}`
            })
            .where("id = :id", { id: participantId })
            .execute();
    },

    // High-performance query for the Tournament Leaderboard
    async getLeaderboard(tournamentId: string, limit: number = 10) {
        return await this.createQueryBuilder('participant')
            .leftJoinAndSelect('participant.studentProfile', 'student')
            .leftJoinAndSelect('student.user', 'user')
            .where('participant.tournamentId = :tournamentId', { tournamentId })
            .groupBy('participant.id')
            .addGroupBy('student.id')
            .addGroupBy('user.id')
            .orderBy('participant.score', 'DESC')
            .addOrderBy('participant.finishedAt', 'ASC') // Tie-breaker: who finished first
            .limit(limit)
            .getMany();
    },

    async markAsFinished(participantId: string) {
        return await this.update(participantId, { 
            finishedAt: new Date() 
        });
    }
});