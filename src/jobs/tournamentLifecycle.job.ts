import cron from 'node-cron';
import { TournamentRepository } from '../repositories/TournamentRepository';
import { TournamentNodeRepository } from '../repositories/TournamentNodeRepository';
import tournamentClueGenerationService from '../services/TournamentClueGenerationService';
import logger from '../utils/logger';

/**
 * Generate random nodes for a tournament with AI-generated clues
 */
const generateTournamentNodes = async (tournamentId: string) => {
    const nodes: any[] = [];
    
    // 1 Treasure (goal)
    nodes.push({
        tournamentId,
        nodeType: 'TREASURE',
        x: Math.floor(Math.random() * 400) + 50, // 50-450 range
        y: Math.floor(Math.random() * 400) + 50,
        challengeConfig: {
            twistType: 'TREASURE',
            data: { message: 'You found the treasure!' },
            difficulty: 0
        },
        trapEffect: undefined
    });
    
    // 20 Clues - Generate using AI
    logger.info('🤖 Generating 20 AI clues for tournament...');
    try {
        const aiClues = await tournamentClueGenerationService.generateClues(20);
        logger.info(`✅ Successfully generated ${aiClues.length} AI clues`);
        
        for (let i = 0; i < 20; i++) {
            const clue = aiClues[i];
            nodes.push({
                tournamentId,
                nodeType: 'CLUE',
                x: Math.floor(Math.random() * 400) + 50,
                y: Math.floor(Math.random() * 400) + 50,
                challengeConfig: {
                    twistType: 'LOGIC_PUZZLE',
                    data: {
                        question: clue.question,
                        correctAnswer: clue.correctAnswer,
                        hint: clue.hint,
                        category: clue.category
                    },
                    difficulty: 2 // Medium difficulty
                },
                trapEffect: undefined
            });
        }
    } catch (error: any) {
        logger.error(`❌ Failed to generate AI clues: ${error.message}`);
        // Fallback to placeholder clues if AI fails
        for (let i = 0; i < 20; i++) {
            nodes.push({
                tournamentId,
                nodeType: 'CLUE',
                x: Math.floor(Math.random() * 400) + 50,
                y: Math.floor(Math.random() * 400) + 50,
                challengeConfig: {
                    twistType: 'LOGIC_PUZZLE',
                    data: { 
                        question: 'What is 2 + 2?', 
                        correctAnswer: '4', 
                        hint: 'Basic addition',
                        category: 'Mathematics'
                    },
                    difficulty: 2
                },
                trapEffect: undefined
            });
        }
    }
    
    // 10 Traps (hazards)
    const trapEffects = [
        { type: 'VOID_DARKNESS', value: -25 },
        { type: 'CHAOS_STORM', value: -25 },
        { type: 'MIRAGE', value: -25 }
    ];
    
    for (let i = 0; i < 10; i++) {
        nodes.push({
            tournamentId,
            nodeType: 'TRAP',
            x: Math.floor(Math.random() * 400) + 50,
            y: Math.floor(Math.random() * 400) + 50,
            challengeConfig: {
                twistType: 'TRAP',
                data: { effect: trapEffects[i % 3].type },
                difficulty: 0
            },
            trapEffect: trapEffects[i % 3]
        });
    }
    
    logger.info(`📊 Generated ${nodes.length} total nodes: 1 treasure, 20 clues, 10 traps`);
    return nodes;
};

/**
 * Calculate next Sunday at 10 AM
 */
const getNextSunday10AM = (): Date => {
    const now = new Date();
    const nextSunday = new Date(now);
    
    // Get days until next Sunday (0 = Sunday, 1 = Monday, etc.)
    const daysUntilSunday = (7 - now.getDay()) % 7;
    
    // If today is Sunday and it's before 10 AM, use today
    // Otherwise, use next Sunday
    if (daysUntilSunday === 0 && now.getHours() < 10) {
        nextSunday.setDate(now.getDate());
    } else if (daysUntilSunday === 0) {
        // It's Sunday but after 10 AM, so next Sunday is in 7 days
        nextSunday.setDate(now.getDate() + 7);
    } else {
        nextSunday.setDate(now.getDate() + daysUntilSunday);
    }
    
    // Set time to 10:00 AM
    nextSunday.setHours(10, 0, 0, 0);
    
    return nextSunday;
};

/**
 * Create a new tournament scheduled for the future
 */
const createNextTournament = async () => {
    try {
        // Schedule next tournament for Sunday at 10 AM
        const startTime = getNextSunday10AM();
        
        // Format date for tournament name
        const dateStr = startTime.toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric' 
        });
        
        const tournament = await TournamentRepository.save({
            name: `Weekly Tournament - ${dateStr}`,
            type: 'COMMON',
            status: 'SCHEDULED',
            startTime,
            maxParticipants: 100,
            currentParticipantsCount: 0,
            globalModifier: null
        });
        
        // Generate nodes for the tournament (with AI-generated clues)
        const nodes = await generateTournamentNodes(tournament.id);
        await TournamentNodeRepository.save(nodes);
        
        logger.info(`🎮 Auto-created next weekly tournament: ${tournament.name} (${tournament.id})`);
        
        return tournament;
    } catch (error: any) {
        logger.error(`❌ Failed to create next tournament: ${error.message}`);
        return null;
    }
};

/**
 * Tournament Lifecycle Job
 * This job manages the automated transitions of tournament states.
 */
export const tournamentLifecycleJob = () => {
    // Initialize: Create first tournament if none exists
    const initializeTournaments = async () => {
        try {
            if (!TournamentRepository) {
                logger.error('❌ TournamentRepository is not initialized yet.');
                return;
            }

            // Check if there's any scheduled or active tournament
            const existingCount = await TournamentRepository.count({
                where: [
                    { status: 'SCHEDULED' },
                    { status: 'ACTIVE' }
                ]
            });

            if (existingCount === 0) {
                logger.info('🎯 No active or scheduled tournaments found. Creating initial weekly tournament...');
                await createNextTournament();
            } else {
                logger.info(`✅ Found ${existingCount} active/scheduled tournament(s)`);
            }
        } catch (error: any) {
            logger.error(`❌ Error initializing tournaments: ${error.message}`);
        }
    };

    // Run initialization after a short delay to ensure DB is ready
    setTimeout(initializeTournaments, 5000);

    // Run every minute (* * * * *)
    cron.schedule('* * * * *', async () => {
        try {
            // ✅ Safety check: Ensure the repository is initialized
            if (!TournamentRepository) {
                logger.error('❌ TournamentRepository is not initialized yet.');
                return;
            }

            const now = new Date();

            // 1. START TOURNAMENTS
            const toStart = await TournamentRepository.createQueryBuilder('tournament')
                .where('tournament.status = :status', { status: 'SCHEDULED' })
                .andWhere('tournament.startTime <= :now', { now })
                .getMany();

            if (toStart && toStart.length > 0) {
                for (const tournament of toStart) {
                    await TournamentRepository.update(tournament.id, { status: 'ACTIVE' });
                    logger.info(`⚔️ Tournament Started: ${tournament.name} (${tournament.id})`);
                }
            }

            // 2. COMPLETE TOURNAMENTS (Auto-complete after 60 mins)
            const oneHourAgo = new Date(now.getTime() - (60 * 60 * 1000));
            
            const toComplete = await TournamentRepository.createQueryBuilder('tournament')
                .where('tournament.status = :status', { status: 'ACTIVE' })
                .andWhere('tournament.startTime <= :oneHourAgo', { oneHourAgo })
                .getMany();

            if (toComplete && toComplete.length > 0) {
                for (const tournament of toComplete) {
                    await TournamentRepository.update(tournament.id, { 
                        status: 'COMPLETED',
                        endTime: now
                    });
                    logger.info(`🏁 Tournament Finished: ${tournament.name} (${tournament.id})`);
                    
                    // Clean up tournament nodes for completed tournament
                    try {
                        await TournamentNodeRepository.delete({ tournamentId: tournament.id });
                        logger.info(`🧹 Cleaned up nodes for completed tournament: ${tournament.id}`);
                    } catch (err: any) {
                        logger.error(`Failed to clean up nodes: ${err.message}`);
                    }
                }
                
                // 3. AUTO-SCHEDULE NEXT WEEKLY TOURNAMENT
                // Check if there's already a scheduled tournament
                const scheduledCount = await TournamentRepository.count({
                    where: { status: 'SCHEDULED' }
                });
                
                if (scheduledCount === 0) {
                    logger.info('📋 No scheduled tournaments found. Creating next weekly tournament...');
                    await createNextTournament();
                } else {
                    logger.info(`✅ Next tournament already scheduled (${scheduledCount} found)`);
                }
            }

        } catch (error: any) {
            // Logs the specific error message to identify if it's a DB connection issue
            logger.error(`❌ Error in Tournament Lifecycle Job: ${error.message}`);
        }
    });

    logger.info('🕒 Tournament Lifecycle Cron Job initialized.');
    logger.info('📅 Weekly tournaments scheduled for Sundays at 10:00 AM');
};