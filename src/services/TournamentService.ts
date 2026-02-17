import { TournamentNodeRepository } from "../repositories/TournamentNodeRepository";
import { TournamentParticipantRepository } from "../repositories/TournamentParticipantRepository";
import { TournamentRepository } from "../repositories/TournamentRepository";
import { getIO } from "../sockets/socket";
import logger from "../utils/logger";

export class TournamentService {
    // Distance threshold to trigger a node (increased to 3 pixels for easier triggering)
    private readonly TRIGGER_DISTANCE = 3;
    // Max distance a student can move between "pings" (Anti-Teleport)
    private readonly MAX_MOVE_SPEED = 150;
    
    // Energy system constants
    private readonly MAX_ENERGY = 100;
    private readonly ENERGY_COST_PER_50_UNITS = 10;
    private readonly ENERGY_REGEN_PER_SECOND = 5;
    private readonly LOW_ENERGY_SPEED_PENALTY = 0.3; // 70% reduction
    
    // Stun constants
    private readonly STUN_DURATION_MS = 5000; // 5 seconds
    private readonly TRAP_ENERGY_DRAIN = 0.5; // 50% energy loss
    
    // Treasure lock
    private readonly MIN_CLUES_FOR_TREASURE = 3; 

    /**
     * List all tournaments
     */
    async listTournaments(studentProfileId: string) {
        const tournaments = await TournamentRepository.find({
            order: { startTime: 'DESC' }
        });

        // Check which tournaments the student has joined
        const joinedTournamentIds = await TournamentParticipantRepository.find({
            where: { studentProfileId },
            select: ['tournamentId']
        });

        const joinedIds = new Set(joinedTournamentIds.map(p => p.tournamentId));

        // Get actual participant counts for each tournament
        const tournamentList = await Promise.all(tournaments.map(async (t) => {
            const actualCount = await TournamentParticipantRepository.count({
                where: { tournamentId: t.id }
            });

            return {
                id: t.id,
                name: t.name,
                status: t.status,
                startTime: t.startTime,
                endTime: t.endTime,
                participantCount: actualCount, // Use actual count from database
                maxParticipants: t.maxParticipants,
                isJoined: joinedIds.has(t.id)
            };
        }));

        return tournamentList;
    }

    /**
     * Fetch real-time rankings for the tournament
     */
    async getLeaderboard(tournamentId: string, limit: number = 10) {
        const participants = await TournamentParticipantRepository.getLeaderboard(tournamentId, limit);
        
        // Format the response to include student names
        return participants.map((participant, index) => ({
            rank: index + 1,
            studentName: participant.studentProfile?.user?.fullname || 'Unknown Player',
            score: participant.score,
            completedAt: participant.finishedAt
        }));
    }

    /**
     * Calculate proximity to nearest node (for radar feature)
     */
    async getProximity(tournamentId: string, studentProfileId: string) {
        const participant = await TournamentParticipantRepository.getStudentProgress(tournamentId, studentProfileId);
        
        if (!participant) throw new Error('Participation record not found');

        const nodes = await TournamentNodeRepository.getMapLayout(tournamentId);
        const currentX = participant.progressState.currentX;
        const currentY = participant.progressState.currentY;
        
        // Find nearest CLUE or TREASURE (not traps)
        let nearestNode = null;
        let minDistance = Infinity;
        
        for (const node of nodes) {
            if (node.nodeType === 'TRAP') continue; // Skip traps
            
            // Skip treasure if locked
            if (node.nodeType === 'TREASURE' && participant.progressState.cluesFound < this.MIN_CLUES_FOR_TREASURE) {
                continue;
            }
            
            const distance = Math.sqrt(
                Math.pow(node.x - currentX, 2) + 
                Math.pow(node.y - currentY, 2)
            );
            
            if (distance < minDistance) {
                minDistance = distance;
                nearestNode = {
                    type: node.nodeType,
                    distance: Math.round(distance),
                    direction: this.calculateDirection(currentX, currentY, node.x, node.y)
                };
            }
        }
        
        // Calculate signal strength (0-100, inverse of distance)
        const signalStrength = nearestNode 
            ? Math.max(0, Math.min(100, 100 - (nearestNode.distance / 5)))
            : 0;
        
        return {
            nearestNode,
            signalStrength: Math.round(signalStrength),
            treasureLocked: participant.progressState.cluesFound < this.MIN_CLUES_FOR_TREASURE,
            cluesFound: participant.progressState.cluesFound
        };
    }
    
    /**
     * Calculate direction from current position to target
     */
    private calculateDirection(fromX: number, fromY: number, toX: number, toY: number): string {
        const dx = toX - fromX;
        const dy = toY - fromY;
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
        
        // Convert angle to compass direction
        if (angle >= -22.5 && angle < 22.5) return 'E';
        if (angle >= 22.5 && angle < 67.5) return 'SE';
        if (angle >= 67.5 && angle < 112.5) return 'S';
        if (angle >= 112.5 && angle < 157.5) return 'SW';
        if (angle >= 157.5 || angle < -157.5) return 'W';
        if (angle >= -157.5 && angle < -112.5) return 'NW';
        if (angle >= -112.5 && angle < -67.5) return 'N';
        return 'NE';
    }

    async registerStudent(tournamentId: string, studentProfileId: string) {
        const tournament = await TournamentRepository.findOneBy({ id: tournamentId });
        
        if (!tournament) throw new Error('Tournament not found');

        // Allow joining SCHEDULED or ACTIVE tournaments
        if (tournament.status === 'COMPLETED') {
            throw new Error('Registration is closed for this tournament');
        }

        // Check if already joined
        const existing = await TournamentParticipantRepository.findOne({
            where: { tournamentId, studentProfileId }
        });
        
        if (existing) {
            // Already joined, return existing record
            return existing;
        }

        if (tournament.currentParticipantsCount >= tournament.maxParticipants) {
            throw new Error('Tournament capacity reached');
        }

        try {
            const joined = await TournamentRepository.incrementParticipantCount(tournamentId, tournament.maxParticipants);
            if (joined.affected === 0) throw new Error('Failed to join: Tournament just became full');

            return await TournamentParticipantRepository.save({
                tournamentId,
                studentProfileId,
                progressState: { 
                    visitedNodeIds: [], 
                    triggeredTrapIds: [], 
                    currentX: 0, 
                    currentY: 0,
                    energy: 100,
                    isStunned: false,
                    stunnedUntil: null,
                    cluesFound: 0,
                    lastMoveTime: new Date()
                }
            });
        } catch (error: any) {
            // Handle duplicate entry error (race condition)
            if (error.code === 'ER_DUP_ENTRY' || error.message?.includes('Duplicate entry')) {
                // User already joined (race condition), fetch and return existing record
                const existing = await TournamentParticipantRepository.findOne({
                    where: { tournamentId, studentProfileId }
                });
                if (existing) {
                    return existing;
                }
            }
            // Re-throw other errors
            throw error;
        }
    }

    async updateLocation(tournamentId: string, studentProfileId: string, x: number, y: number) {
        const participant = await TournamentParticipantRepository.getStudentProgress(tournamentId, studentProfileId);
        
        if (!participant) throw new Error('Participation record not found');

        if (participant.tournament.status !== 'ACTIVE') {
            throw new Error('Tournament is not currently active');
        }

        if (participant.finishedAt) {
            throw new Error('You have already completed this tournament');
        }
        
        // Initialize triggeredTrapIds if it doesn't exist (for old records)
        if (!participant.progressState.triggeredTrapIds) {
            participant.progressState.triggeredTrapIds = [];
            logger.info(`🔧 Initialized triggeredTrapIds for player ${participant.studentProfileId}`);
        }
        
        // Check if player is stunned
        if (participant.progressState.isStunned && participant.progressState.stunnedUntil) {
            const now = new Date();
            if (now < new Date(participant.progressState.stunnedUntil)) {
                const remainingMs = new Date(participant.progressState.stunnedUntil).getTime() - now.getTime();
                throw new Error(`You are stunned! Wait ${Math.ceil(remainingMs / 1000)} seconds`);
            } else {
                // Stun expired, clear it and save immediately
                participant.progressState.isStunned = false;
                participant.progressState.stunnedUntil = null;
                
                logger.info(`✅ Stun cleared for player ${participant.studentProfileId}. Triggered traps: [${participant.progressState.triggeredTrapIds?.join(', ') || 'none'}]`);
                
                // Save the cleared stun state immediately
                // IMPORTANT: Don't reload participant here - it would overwrite triggeredTrapIds
                await TournamentParticipantRepository.updateProgress(
                    participant.id, 
                    participant.progressState, 
                    0 // No points change
                );
            }
        }
        
        // Regenerate energy based on time since last move
        const now = new Date();
        const lastMoveTime = new Date(participant.progressState.lastMoveTime || now);
        const secondsSinceLastMove = (now.getTime() - lastMoveTime.getTime()) / 1000;
        
        // Only regenerate if idle for at least 2 seconds
        if (secondsSinceLastMove >= 2) {
            const energyRegen = Math.floor(secondsSinceLastMove * this.ENERGY_REGEN_PER_SECOND);
            participant.progressState.energy = Math.min(this.MAX_ENERGY, participant.progressState.energy + energyRegen);
        }

        const distanceMoved = Math.sqrt(
            Math.pow(x - participant.progressState.currentX, 2) + 
            Math.pow(y - participant.progressState.currentY, 2)
        );

        if (distanceMoved > this.MAX_MOVE_SPEED) {
            throw new Error('Movement too fast: Possible teleportation detected');
        }
        
        // Calculate energy cost
        const energyCost = Math.floor(distanceMoved / 50) * this.ENERGY_COST_PER_50_UNITS;
        
        // CRITICAL: Check if player has enough energy BEFORE allowing movement
        if (participant.progressState.energy < energyCost) {
            // Return exhausted error with current energy
            const error: any = new Error('EXHAUSTED');
            error.code = 'EXHAUSTED';
            error.energy = participant.progressState.energy;
            throw error;
        }
        
        // Deduct energy
        participant.progressState.energy = Math.max(0, participant.progressState.energy - energyCost);
        participant.progressState.lastMoveTime = now;

        const nodes = await TournamentNodeRepository.getMapLayout(tournamentId);
        
        const activeNode = nodes.find(node => {
            const distance = Math.sqrt(Math.pow(node.x - x, 2) + Math.pow(node.y - y, 2));
            return distance <= this.TRIGGER_DISTANCE;
        });

        let triggerEffect = null;
        if (activeNode) {
            logger.info(`📍 Player ${participant.studentProfileId} near node ${activeNode.id} (type: ${activeNode.nodeType}). Current triggered traps: [${participant.progressState.triggeredTrapIds?.join(', ') || 'none'}]`);
            triggerEffect = await this.handleNodeActivation(participant, activeNode);
        }

        // Update state
        participant.progressState.currentX = x;
        participant.progressState.currentY = y;
        
        logger.info(`💾 Saving progress for player ${participant.studentProfileId}. triggeredTrapIds BEFORE save: [${participant.progressState.triggeredTrapIds?.join(', ') || 'none'}]`);
        
        await TournamentParticipantRepository.updateProgress(
            participant.id, 
            participant.progressState, 
            triggerEffect?.points || 0
        );
        
        logger.info(`✅ Progress saved for player ${participant.studentProfileId}. Score change: ${triggerEffect?.points || 0}`);
        
        // Verify the save by reading back
        const verifyParticipant = await TournamentParticipantRepository.findOne({
            where: { id: participant.id }
        });
        if (verifyParticipant) {
            logger.info(`🔍 Verification: triggeredTrapIds AFTER save: [${verifyParticipant.progressState.triggeredTrapIds?.join(', ') || 'none'}]`);
        }

        // ✅ SOCKET EMIT: If points were changed, tell the frontend to refresh the leaderboard
        if (triggerEffect && triggerEffect.points !== 0) {
            try {
                const io = getIO();
                // Fetch updated leaderboard and emit it (use formatted version)
                const leaderboard = await this.getLeaderboard(tournamentId, 10);
                io.emit(`leaderboardUpdate:${tournamentId}`, leaderboard);
            } catch (err) {
                // Silently fail if socket isn't ready, don't break the game
                console.error("Socket emit failed:", err);
            }
        }

        return { 
            x, 
            y, 
            trigger: triggerEffect,
            energy: participant.progressState.energy,
            isStunned: participant.progressState.isStunned,
            cluesFound: participant.progressState.cluesFound
        };
    }

    private async handleNodeActivation(participant: any, node: any) {
        if (node.nodeType === 'TREASURE') {
            // Check treasure lock - need 3 clues first
            if (participant.progressState.cluesFound < this.MIN_CLUES_FOR_TREASURE) {
                return { 
                    type: 'TREASURE_LOCKED', 
                    message: `Treasure is locked! Find ${this.MIN_CLUES_FOR_TREASURE - participant.progressState.cluesFound} more clues.`,
                    points: 0,
                    cluesNeeded: this.MIN_CLUES_FOR_TREASURE,
                    cluesFound: participant.progressState.cluesFound
                };
            }
            
            // Mark participant as finished
            await TournamentParticipantRepository.markAsFinished(participant.id);
            
            // Mark the entire tournament as COMPLETED (winner-takes-all)
            await TournamentRepository.update(participant.tournamentId, {
                status: 'COMPLETED',
                endTime: new Date()
            });
            
            logger.info(`🏆 Tournament ${participant.tournamentId} completed! Winner found treasure.`);
            
            // Emit tournament completion to all participants
            try {
                const io = getIO();
                io.emit(`tournamentCompleted:${participant.tournamentId}`, {
                    message: 'Tournament completed! A player found the treasure!',
                    winnerId: participant.studentProfileId
                });
            } catch (err) {
                console.error("Socket emit failed:", err);
            }
            
            return { 
                type: 'TREASURE', 
                node, 
                message: 'Victory! Treasure Found.', 
                points: 500,
                energy: participant.progressState.energy,
                isStunned: false
            };
        }

        // Check if trap was already triggered by this participant
        if (node.nodeType === 'TRAP') {
            const alreadyTriggered = participant.progressState.triggeredTrapIds.includes(node.id);
            
            logger.info(`🔍 Trap check for node ${node.id}: alreadyTriggered=${alreadyTriggered}, triggeredTrapIds=[${participant.progressState.triggeredTrapIds.join(', ')}]`);
            
            if (!alreadyTriggered) {
                participant.progressState.triggeredTrapIds.push(node.id);
                
                logger.info(`🎯 Trap ${node.id} triggered by player ${participant.studentProfileId}. Updated triggeredTrapIds: [${participant.progressState.triggeredTrapIds.join(', ')}]`);
                
                // Apply stun effect
                const now = new Date();
                participant.progressState.isStunned = true;
                participant.progressState.stunnedUntil = new Date(now.getTime() + this.STUN_DURATION_MS);
                
                // Drain 50% energy
                const energyLoss = Math.floor(participant.progressState.energy * this.TRAP_ENERGY_DRAIN);
                participant.progressState.energy = Math.max(0, participant.progressState.energy - energyLoss);
                
                logger.info(`⚡ Player ${participant.studentProfileId} hit trap! Stunned for ${this.STUN_DURATION_MS}ms, lost ${energyLoss} energy`);
                
                return { 
                    type: 'TRAP', 
                    node, 
                    effect: node.trapEffect, 
                    points: -25,
                    energy: participant.progressState.energy,
                    isStunned: true,
                    stunnedUntil: participant.progressState.stunnedUntil,
                    energyLoss
                };
            } else {
                logger.info(`⚠️ Trap ${node.id} already triggered by player ${participant.studentProfileId}. Skipping.`);
            }
        }

        // Check if clue was already visited by this participant
        if (node.nodeType === 'CLUE' && !participant.progressState.visitedNodeIds.includes(node.id)) {
            participant.progressState.visitedNodeIds.push(node.id);
            // Increment clues found counter
            participant.progressState.cluesFound = (participant.progressState.cluesFound || 0) + 1;
            
            logger.info(`🔍 Player ${participant.studentProfileId} found clue ${participant.progressState.cluesFound}/${this.MIN_CLUES_FOR_TREASURE}`);
            
            // Don't give points yet - only when they solve it
            return { 
                type: 'CLUE', 
                node, 
                data: node.challengeConfig, 
                nodeId: node.id, 
                points: 0,
                cluesFound: participant.progressState.cluesFound,
                energy: participant.progressState.energy,
                isStunned: false
            };
        }

        // Node already triggered/visited - no action
        return null;
    }

    // New method to award points for solving a clue
    async solveClue(tournamentId: string, studentProfileId: string, nodeId: string, isCorrect: boolean) {
        const participant = await TournamentParticipantRepository.findOne({
            where: { tournamentId, studentProfileId },
            relations: ['tournament']
        });

        if (!participant) throw new Error('Participation record not found');

        // Award points only if correct
        const points = isCorrect ? 50 : 0;
        
        if (points > 0) {
            await TournamentParticipantRepository.updateProgress(
                participant.id,
                participant.progressState,
                points
            );

            // Emit leaderboard update
            try {
                const io = getIO();
                const leaderboard = await this.getLeaderboard(tournamentId, 10);
                io.emit(`leaderboardUpdate:${tournamentId}`, leaderboard);
            } catch (err) {
                console.error("Socket emit failed:", err);
            }
        }

        return { success: true, points };
    }

    async getParticipantStatus(tournamentId: string, studentProfileId: string) {
        const participant = await TournamentParticipantRepository.findOne({
            where: { tournamentId, studentProfileId },
            relations: ['tournament']
        });

        if (!participant) {
            return { 
                success: false,
                error: 'Participation record not found' 
            };
        }

        // Check and clear expired stun
        if (participant.progressState.isStunned && participant.progressState.stunnedUntil) {
            const now = new Date();
            if (now >= new Date(participant.progressState.stunnedUntil)) {
                // Stun expired, clear it
                participant.progressState.isStunned = false;
                participant.progressState.stunnedUntil = null;
                
                // Save the cleared stun state
                await TournamentParticipantRepository.updateProgress(
                    participant.id, 
                    participant.progressState, 
                    0 // No points change
                );
                
                logger.info(`✅ Stun auto-cleared for player ${participant.studentProfileId} on status check`);
            }
        }

        return {
            success: true,
            data: {
                tournamentId: participant.tournamentId,
                status: participant.tournament.status, // Use actual tournament status
                currentX: participant.progressState.currentX || 0,
                currentY: participant.progressState.currentY || 0,
                score: participant.score,
                progressState: participant.progressState,
                startTime: participant.tournament.startTime,
                endTime: participant.tournament.endTime,
                finishedAt: participant.finishedAt, // Include finish time
                hasCompletedTournament: !!participant.finishedAt // Explicit flag
            }
        };
    }
}