import AppDataSource from '../ormconfig';
import { Tournament } from '../entities/Tournament';

export const TournamentRepository = AppDataSource.getRepository(Tournament).extend({
    // Atomic increment to handle high-concurrency joins safely
    async incrementParticipantCount(tournamentId: string, maxParticipants: number) {
        return await this.createQueryBuilder()
            .update(Tournament)
            .set({ currentParticipantsCount: () => "currentParticipantsCount + 1" })
            .where("id = :id AND currentParticipantsCount < :max", { 
                id: tournamentId, 
                max: maxParticipants 
            })
            .execute();
    },

    async findActiveTournaments() {
        return await this.find({
            where: { status: 'ACTIVE' },
            relations: ['nodes']
        });
    },

    async updateStatus(tournamentId: string, status: string) {
        return await this.update(tournamentId, { status });
    }
});