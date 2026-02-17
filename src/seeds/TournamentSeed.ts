import { TournamentRepository } from '../repositories/TournamentRepository';
import { TournamentNodeRepository } from '../repositories/TournamentNodeRepository';
import logger from '../utils/logger';

export class TournamentSeedService {

    /**
     * Main entry point to initialize the tournament system.
     * Checks for existing data and seeds a new tournament with its map nodes.
     */
    public async initializeTournamentSystem() {
        try {
            // 1. Check if we already have tournaments to avoid duplicates
            const count = await TournamentRepository.count();
            if (count > 0) {
                return; // System already has data, skip seeding
            }

            logger.info("🌱 No tournaments found. Initializing 'The Grand Odyssey Hunt'...");

            // 2. Create the initial Tournament container
            const tournament = await TournamentRepository.save({
                name: "The Grand Odyssey Hunt",
                type: "COMMON",
                status: "SCHEDULED",
                startTime: new Date(Date.now() + 86400000), // Starts in 24 hours
                maxParticipants: 100,
                currentParticipantsCount: 0,
                globalModifier: { type: 'NONE', intensity: 0 }
            });

            // 3. Generate the Twisted Map Content
            await this.seedTreasureHunt(tournament.id);

            logger.info(`✅ Successfully seeded tournament and nodes for: ${tournament.name}`);
        } catch (error: any) {
            logger.error("❌ Error during Tournament Seeding process:", error.message);
        }
    }

    /**
     * Procedure to seed a new Treasure Hunt Map (Coordinates, Traps, Clues)
     */
    public async seedTreasureHunt(tournamentId: string) {
        const nodes = [];

        // 1. Place 1 Hidden Treasure
        nodes.push({
            tournamentId,
            nodeType: 'TREASURE',
            x: Math.floor(Math.random() * 500),
            y: Math.floor(Math.random() * 500),
            challengeConfig: { twistType: 'FINAL_RELIC', data: {}, difficulty: 10 }
        });

        // 2. Place 5 Clues with "Common" Logic Puzzles
        for (let i = 0; i < 5; i++) {
            nodes.push({
                tournamentId,
                nodeType: 'CLUE',
                x: Math.floor(Math.random() * 500),
                y: Math.floor(Math.random() * 500),
                challengeConfig: { 
                    twistType: 'LOGIC_PATTERN', 
                    data: { patternId: `p-${i}` }, 
                    difficulty: 5 
                }
            });
        }

        // 3. Place 8 Traps (Disasters)
        const trapTypes = ['VOID_DARKNESS', 'CHAOS_STORM', 'MIRAGE'];
        for (let i = 0; i < 8; i++) {
            nodes.push({
                tournamentId,
                nodeType: 'TRAP',
                x: Math.floor(Math.random() * 500),
                y: Math.floor(Math.random() * 500),
                challengeConfig: { twistType: 'DISASTER', data: {}, difficulty: 7 },
                trapEffect: { 
                    type: trapTypes[i % trapTypes.length], 
                    value: 1.0 
                }
            });
        }

        return await TournamentNodeRepository.seedNodes(nodes);
    }
}