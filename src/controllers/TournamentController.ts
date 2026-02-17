import { Request, Response } from 'express';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { TournamentService } from '../services/TournamentService';
import { param } from '../utils/param';
import AppDataSource from '../ormconfig';
import { StudentProfile } from '../entities/StudentProfile';

// Initialize repositories and services
const tournamentService = new TournamentService();
const userRepository = new UserRepository();

export class TournamentController {

    /**
     * List all tournaments
     * GET /api/tournament/list
     */
    public async listTournaments(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await userRepository.findByKeycloakId(keycloakId!);
            if (!user) return res.status(404).json({ success: false, error: 'User not found' });

            const profileRepo = AppDataSource.getRepository(StudentProfile);
            const profile = await profileRepo.findOne({ where: { userId: user.id } });
            if (!profile) return res.status(404).json({ success: false, error: 'Student profile not found' });

            const result = await tournamentService.listTournaments(profile.id);
            return res.status(200).json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('Error listing tournaments:', error);
            return res.status(500).json({ 
                success: false,
                error: 'Failed to fetch tournaments' 
            });
        }
    }

    /**
     * Join a Tournament
     * Resolves User -> StudentProfile -> TournamentParticipant
     */
    public async joinTournament(req: Request, res: Response): Promise<Response> {
        try {
            // 1. Authenticate via Keycloak Token
            const { keycloakId } = getUserFromToken(req);
            if (!keycloakId) {
                return res.status(401).json({ success: false, error: 'Unauthorized' });
            }

            // 2. Resolve internal user
            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, error: 'User not found' });
            }

            // 3. Resolve the StudentProfile associated with this User
            // This is critical to avoid the Foreign Key Constraint Error
            const profileRepo = AppDataSource.getRepository(StudentProfile);
            const profile = await profileRepo.findOne({ where: { userId: user.id } });

            if (!profile) {
                return res.status(404).json({ 
                    success: false,
                    error: 'Student profile not found. Please complete your profile setup first.' 
                });
            }

            const tournamentId = param(req.params.id);

            // 4. Call Service using the Profile ID (the correct FK)
            const participant = await tournamentService.registerStudent(tournamentId, profile.id);
            
            logger.info(`Student Profile ${profile.id} (User: ${user.id}) joined tournament ${tournamentId}`);
            
            // 5. Return the same structure as getStatus for consistency
            const statusResult = await tournamentService.getParticipantStatus(tournamentId, profile.id);
            
            return res.status(201).json(statusResult);

        } catch (error: any) {
            logger.error('Error joining tournament:', error);

            if (error.message.includes('not found')) {
                return res.status(404).json({ success: false, error: error.message });
            }
            if (error.message.includes('capacity') || error.message.includes('closed')) {
                return res.status(400).json({ success: false, error: error.message });
            }

            return res.status(500).json({ success: false, error: 'Internal server error joining tournament' });
        }
    }

    /**
     * Update Location and Process Hazards
     */
    public async moveAvatar(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await userRepository.findByKeycloakId(keycloakId!);
            
            if (!user) return res.status(404).json({ success: false, error: 'User not found' });

            // Resolve Profile ID for move logic consistency
            const profileRepo = AppDataSource.getRepository(StudentProfile);
            const profile = await profileRepo.findOne({ where: { userId: user.id } });
            
            if (!profile) return res.status(404).json({ success: false, error: 'Student profile not found' });

            const tournamentId = param(req.params.id);
            const { x, y } = req.body;

            if (typeof x !== 'number' || typeof y !== 'number') {
                return res.status(400).json({ success: false, error: 'Valid coordinates (x, y) are required' });
            }

            const result = await tournamentService.updateLocation(
                tournamentId,
                profile.id,
                x,
                y
            );

            return res.status(200).json({ success: true, data: result });

        } catch (error: any) {
            logger.error('Error processing movement:', error);

            // Handle EXHAUSTED error specifically
            if (error.code === 'EXHAUSTED' || error.message === 'EXHAUSTED') {
                return res.status(403).json({ 
                    success: false, 
                    error: 'EXHAUSTED',
                    energy: error.energy || 0,
                    message: 'Insufficient energy to move. Wait for regeneration.'
                });
            }

            if (error.message.includes('not currently active')) {
                return res.status(403).json({ success: false, error: error.message });
            }
            if (error.message.includes('teleportation')) {
                return res.status(400).json({ success: false, error: 'Movement rejected: distance too great' });
            }
            if (error.message.includes('stunned')) {
                return res.status(403).json({ success: false, error: error.message });
            }
            if (error.message.includes('not found')) {
                return res.status(404).json({ success: false, error: error.message });
            }

            return res.status(500).json({ success: false, error: 'Error processing movement' });
        }
    }

    /**
     * Solve a clue
     * POST /api/tournament/:id/solve-clue
     */
    public async solveClue(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await userRepository.findByKeycloakId(keycloakId!);
            
            if (!user) return res.status(404).json({ success: false, error: 'User not found' });

            const profileRepo = AppDataSource.getRepository(StudentProfile);
            const profile = await profileRepo.findOne({ where: { userId: user.id } });
            
            if (!profile) return res.status(404).json({ success: false, error: 'Student profile not found' });

            const tournamentId = param(req.params.id);
            const { nodeId, isCorrect } = req.body;

            if (!nodeId || typeof isCorrect !== 'boolean') {
                return res.status(400).json({ success: false, error: 'nodeId and isCorrect are required' });
            }

            const result = await tournamentService.solveClue(tournamentId, profile.id, nodeId, isCorrect);

            return res.status(200).json(result);

        } catch (error: any) {
            logger.error('Error solving clue:', error);
            return res.status(500).json({ success: false, error: 'Error solving clue' });
        }
    }

    /**
     * Get Tournament Leaderboard
     */
    public async getLeaderboard(req: Request, res: Response): Promise<Response> {
        try {
            const tournamentId = param(req.params.id);
            const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;

            const result = await tournamentService.getLeaderboard(tournamentId, limit);

            return res.status(200).json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('Leaderboard fetch error:', error);
            return res.status(500).json({ 
                success: false,
                error: 'Failed to fetch leaderboard' 
            });
        }
    }

    /**
     * Check Student Participation Status
     * GET /api/tournaments/:id/status
     */
    public async getStatus(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await userRepository.findByKeycloakId(keycloakId!);
            if (!user) return res.status(404).json({ success: false, error: 'User not found' });

            const profileRepo = AppDataSource.getRepository(StudentProfile);
            const profile = await profileRepo.findOne({ where: { userId: user.id } });
            if (!profile) return res.status(404).json({ success: false, error: 'Student profile not found' });

            const tournamentId = param(req.params.id);
            const result = await tournamentService.getParticipantStatus(tournamentId, profile.id);

            if (!result.success) {
                return res.status(404).json(result);
            }

            return res.status(200).json(result);
        } catch (error: any) {
            logger.error('Error fetching tournament status:', error);
            return res.status(500).json({ success: false, error: 'Error fetching status' });
        }
    }

    /**
     * Get proximity radar data
     * GET /api/tournament/:id/proximity
     */
    public async getProximity(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const user = await userRepository.findByKeycloakId(keycloakId!);
            if (!user) return res.status(404).json({ success: false, error: 'User not found' });

            const profileRepo = AppDataSource.getRepository(StudentProfile);
            const profile = await profileRepo.findOne({ where: { userId: user.id } });
            if (!profile) return res.status(404).json({ success: false, error: 'Student profile not found' });

            const tournamentId = param(req.params.id);
            const result = await tournamentService.getProximity(tournamentId, profile.id);

            return res.status(200).json({
                success: true,
                data: result
            });
        } catch (error: any) {
            logger.error('Error getting proximity:', error);
            return res.status(500).json({ success: false, error: 'Error getting proximity data' });
        }
    }
}