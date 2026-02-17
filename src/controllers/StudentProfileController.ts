import { Request, Response } from 'express';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { FollowRepository } from '../repositories/FollowRepository';
import { StudentProfile } from '../entities/StudentProfile';
import { param } from '../utils/param';

const studentProfileRepository = new StudentProfileRepository();
const followRepository = new FollowRepository();
const userRepository = new UserRepository();

export class StudentProfileController {

    /**
     * Create student profile
     * POST /api/student-profiles
     */
    public async createProfile(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can create a student profile' });
            }

            // Check if profile already exists
            const existingProfile = await studentProfileRepository.findByUserId(user.id);
            if (existingProfile) {
                return res.status(400).json({ message: 'Profile already exists' });
            }

            const profileData = {
                userId: user.id,
                ...req.body
            };

            const profile = await studentProfileRepository.create(profileData);

            logger.info('Student profile created', {
                userId: user.id,
                profileId: profile.id
            });

            return res.status(201).json({
                message: 'Profile created successfully',
                profile
            });

        } catch (error) {
            logger.error('Error creating student profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get my profile
     * GET /api/student-profiles/me
     */
    public async getMyProfile(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            return res.status(200).json({ profile });

        } catch (error) {
            logger.error('Error fetching profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get profile by ID
     * GET /api/student-profiles/:profileId
     */
    public async getProfileById(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);
            const { keycloakId } = getUserFromToken(req); // Get current user's ID

            const profile = await studentProfileRepository.findById(profileId);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            let currentProfile: StudentProfile | null = null;
            let isFollowing = false;
            let isFollowedBy = false;

            // Only perform checks if a user is logged in
            if (keycloakId) {
                const currentUser = await userRepository.findByKeycloakId(keycloakId);
                if (currentUser) {
                    currentProfile = await studentProfileRepository.findByUserId(currentUser.id);
                }

                if (currentProfile) {
                    const followerId = currentProfile.id; // The authenticated user's profile ID
                    const followingId = profile.id; // The viewed profile ID

                    // Check if the current user is following the viewed profile
                    isFollowing = await followRepository.isFollowing(followerId, followingId);

                    // Check if the viewed profile is following the current user
                    isFollowedBy = await followRepository.isFollowing(followingId, followerId);
                }
            }

            // Check if profile is public (existing logic)
            if (!profile.isProfilePublic) {
                // Only owner can view private profile
                if (!currentProfile || currentProfile.id !== profile.id) {
                    return res.status(403).json({ message: 'This profile is private' });
                }
            }
            
            // --- Fetch Follow Counts ---
            const followerCount = await followRepository.getFollowerCount(profileId);
            const followingCount = await followRepository.getFollowingCount(profileId);
            
            // --- Construct the enriched response ---
            const enrichedProfile = {
                ...profile,
                stats: {
                    followers: followerCount,
                    following: followingCount,
                },
                // Only include follow status if the user is authenticated and has a profile
                followStatus: currentProfile ? {
                    isFollowing, // Is the logged-in user following the profile?
                    isFollowedBy, // Is the profile following the logged-in user?
                } : undefined,
            };

            return res.status(200).json({ profile: enrichedProfile });

        } catch (error) {
            logger.error('Error fetching profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update my profile
     * PUT /api/student-profiles/me
     */
    public async updateMyProfile(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            // Prevent changing userId
            delete req.body.userId;

            const updatedProfile = await studentProfileRepository.update(profile.id, req.body);

            logger.info('Student profile updated', {
                userId: user.id,
                profileId: profile.id
            });

            return res.status(200).json({
                message: 'Profile updated successfully',
                profile: updatedProfile
            });

        } catch (error) {
            logger.error('Error updating profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Delete my profile
     * DELETE /api/student-profiles/me
     */
    public async deleteMyProfile(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            await studentProfileRepository.delete(profile.id);

            logger.info('Student profile deleted', {
                userId: user.id,
                profileId: profile.id
            });

            return res.status(200).json({ message: 'Profile deleted successfully' });

        } catch (error) {
            logger.error('Error deleting profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get all public profiles
     * GET /api/student-profiles
     */
    public async getAllPublicProfiles(req: Request, res: Response): Promise<Response> {
        try {
            const profiles = await studentProfileRepository.findPublicProfiles();

            return res.status(200).json({
                count: profiles.length,
                profiles
            });

        } catch (error) {
            logger.error('Error fetching profiles:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}
