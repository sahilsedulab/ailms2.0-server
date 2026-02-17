import { Request, Response } from 'express';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { FollowRepository } from '../repositories/FollowRepository';
import { UserRepository } from '../repositories/UserRepository';
import { StudentProfile } from '../entities/StudentProfile';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { ActivityService } from '../services/ActivityService';
import { param } from '../utils/param';

const studentProfileRepository = new StudentProfileRepository();
const followRepository = new FollowRepository();
const userRepository = new UserRepository();

const activityService = new ActivityService();

export class FollowController {

    /**
     * The authenticated user follows another student profile.
     * POST /api/follows/:followingProfileId
     */
    public async followProfile(req: Request, res: Response): Promise<Response> {
        try {
            const followingProfileId = param(req.params.followingProfileId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'Current User not found' });
            }

            const followerProfile = await studentProfileRepository.findByUserId(currentUser.id);
            if (!followerProfile) {
                return res.status(404).json({ message: 'Follower Profile not found. Please create a profile first.' });
            }
            const followerId = followerProfile.id; // The person doing the following

            const followingProfile = await studentProfileRepository.findById(followingProfileId);
            if (!followingProfile) {
                return res.status(404).json({ message: 'Profile to follow not found' });
            }
            const followingId = followingProfile.id; // The person being followed

            if (followerId === followingId) {
                return res.status(400).json({ message: 'Cannot follow yourself' });
            }

            // 1. Check if already following
            const isAlreadyFollowing = await followRepository.isFollowing(followerId, followingId);
            if (isAlreadyFollowing) {
                return res.status(400).json({ message: 'You are already following this profile' });
            }

            // 2. Create the follow record
            const follow = await followRepository.create(followerId, followingId);

            logger.info('Profile followed', { followerId, followingId });

            //3. Create the New follower activity
            const activityCreated = await activityService.createFollowActivity(followerId, followingId);
            logger.log("New Follow Activity Created :", activityCreated);
            
            //4. Create the New post activity

            return res.status(201).json({
                message: 'Profile followed successfully',
                follow,
                // Crucial information for immediate UI update:
                followerProfileId: followerId,
                followingProfileId: followingId
            });

        } catch (error) {
            logger.error('Error following profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * The authenticated user unfollows a student profile.
     * DELETE /api/follows/:followingProfileId
     */
    public async unfollowProfile(req: Request, res: Response): Promise<Response> {
        try {
            const followingProfileId = param(req.params.followingProfileId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'Current User not found' });
            }

            const followerProfile = await studentProfileRepository.findByUserId(currentUser.id);
            if (!followerProfile) {
                // If profile doesn't exist, they can't be following anyone anyway
                return res.status(200).json({ message: 'Unfollowed successfully (no existing profile found)' });
            }
            const followerId = followerProfile.id;

            // Check if the profile to unfollow exists (optional, but good practice)
            const followingProfile = await studentProfileRepository.findById(followingProfileId);
            if (!followingProfile) {
                return res.status(404).json({ message: 'Profile to unfollow not found' });
            }
            const followingId = followingProfile.id;

            // 1. Delete the follow record
            const unfollowed = await followRepository.delete(followerId, followingId);

            if (!unfollowed) {
                // Return 404 if no follow relationship was found to delete
                return res.status(404).json({ message: 'Not currently following this profile' });
            }

            logger.info('Profile unfollowed', { followerId, followingId });

            return res.status(200).json({
                message: 'Profile unfollowed successfully',
                // Crucial information for immediate UI update:
                followerProfileId: followerId,
                followingProfileId: followingId
            });

        } catch (error) {
            logger.error('Error unfollowing profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get the list of profiles following a specific profile.
     * GET /api/follows/:profileId/followers
     */
    public async getFollowers(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);

            const followers = await studentProfileRepository.findFollowers(profileId);

            // Optional: Check if the profile exists and is public before returning the list
            // For simplicity here, we assume if the list is empty, the profile either has no followers or doesn't exist.

            // Crucial information in the response: the list of follower profiles with user data
            return res.status(200).json({
                count: followers.length,
                followers: followers.map(profile => ({
                    id: profile.id,
                    userId: profile.userId,
                    fullname: profile.user.fullname, // Included from relations
                    enrollmentNumber: profile.enrollmentNumber,
                    profilePicture: profile.profilePicture,
                    // Add other public profile fields as needed
                }))
            });

        } catch (error) {
            logger.error('Error fetching followers:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get the list of profiles a specific profile is following.
     * GET /api/follows/:profileId/following
     */
    public async getFollowing(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);

            const following = await studentProfileRepository.findFollowing(profileId);

            // Crucial information in the response: the list of followed profiles with user data
            return res.status(200).json({
                count: following.length,
                following: following.map(profile => ({
                    id: profile.id,
                    userId: profile.userId,
                    fullname: profile.user.fullname, // Included from relations
                    enrollmentNumber: profile.enrollmentNumber,
                    profilePicture: profile.profilePicture,
                    // Add other public profile fields as needed
                }))
            });

        } catch (error) {
            logger.error('Error fetching following list:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Check if the authenticated user is following a specific profile.
     * GET /api/follows/:profileId/status
     */
    public async checkFollowStatus(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'Current User not found' });
            }

            const followerProfile = await studentProfileRepository.findByUserId(currentUser.id);
            if (!followerProfile) {
                return res.status(200).json({ 
                    isFollowing: false,
                    isFollowedBy: false,
                    message: 'No profile found for current user'
                });
            }

            const isFollowing = await followRepository.isFollowing(followerProfile.id, profileId);
            const isFollowedBy = await followRepository.isFollowing(profileId, followerProfile.id);

            return res.status(200).json({
                isFollowing,
                isFollowedBy,
                isMutual: isFollowing && isFollowedBy
            });

        } catch (error) {
            logger.error('Error checking follow status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get mutual followers (users who follow each other).
     * GET /api/follows/:profileId/mutual
     */
    public async getMutualFollowers(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);

            const mutualFollowerIds = await followRepository.getMutualFollowers(profileId);

            if (mutualFollowerIds.length === 0) {
                return res.status(200).json({
                    count: 0,
                    mutualFollowers: []
                });
            }

            // Fetch the actual profiles
            const mutualProfiles = await Promise.all(
                mutualFollowerIds.map(id => studentProfileRepository.findById(id))
            );

            const validProfiles = mutualProfiles.filter(p => p !== null) as StudentProfile[];

            return res.status(200).json({
                count: validProfiles.length,
                mutualFollowers: validProfiles.map(profile => ({
                    id: profile.id,
                    userId: profile.userId,
                    fullname: profile.user.fullname,
                    enrollmentNumber: profile.enrollmentNumber,
                    profilePicture: profile.profilePicture,
                }))
            });

        } catch (error) {
            logger.error('Error fetching mutual followers:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get follow statistics for a profile.
     * GET /api/follows/:profileId/stats
     */
    public async getFollowStats(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);

            // Verify profile exists
            const profile = await studentProfileRepository.findById(profileId);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const followerCount = await followRepository.getFollowerCount(profileId);
            const followingCount = await followRepository.getFollowingCount(profileId);
            const mutualFollowerIds = await followRepository.getMutualFollowers(profileId);

            return res.status(200).json({
                profileId,
                stats: {
                    followers: followerCount,
                    following: followingCount,
                    mutualFollowers: mutualFollowerIds.length
                }
            });

        } catch (error) {
            logger.error('Error fetching follow stats:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}