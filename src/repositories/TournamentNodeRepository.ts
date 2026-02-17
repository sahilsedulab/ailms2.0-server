import AppDataSource from '../ormconfig';
import { TournamentNode } from '../entities/TournamentNode';

export const TournamentNodeRepository = AppDataSource.getRepository(TournamentNode).extend({
    // Fetch all interactive points for a specific tournament
    async getMapLayout(tournamentId: string) {
        return await this.find({
            where: { tournamentId },
            select: ['id', 'nodeType', 'x', 'y', 'challengeConfig', 'trapEffect']
        });
    },

    // Batch insert for seeding map nodes quickly
    async seedNodes(nodes: Partial<TournamentNode>[]) {
        return await this.insert(nodes);
    }
});