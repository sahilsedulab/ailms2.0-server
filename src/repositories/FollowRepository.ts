import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Follow } from '../entities/Follow';

export class FollowRepository {
    private repository: Repository<Follow>;

    constructor() {
        this.repository = AppDataSource.getRepository(Follow);
    }

    /**
     * Creates a new follow relationship.
     * @param followerId The ID of the student profile who is following.
     * @param followingId The ID of the student profile being followed.
     */
    async create(followerId: string, followingId: string): Promise<Follow> {
        const newFollow = this.repository.create({ followerId, followingId });
        return await this.repository.save(newFollow);
    }

    /**
     * Deletes a follow relationship.
     * @param followerId The ID of the student profile who is unfollowing.
     * @param followingId The ID of the student profile being unfollowed.
     */
    async delete(followerId: string, followingId: string): Promise<boolean> {
        const result = await this.repository.delete({ followerId, followingId });
        return result.affected !== 0;
    }

    /**
     * Checks if one profile is already following another.
     * @param followerId The ID of the potential follower.
     * @param followingId The ID of the potential followed profile.
     */
    async isFollowing(followerId: string, followingId: string): Promise<boolean> {
        const count = await this.repository.count({
            where: { followerId, followingId },
        });
        return count > 0;
    }

    /**
     * Get follower count for a profile.
     * @param profileId The ID of the profile.
     */
    async getFollowerCount(profileId: string): Promise<number> {
        return await this.repository.count({
            where: { followingId: profileId },
        });
    }

    /**
     * Get following count for a profile.
     * @param profileId The ID of the profile.
     */
    async getFollowingCount(profileId: string): Promise<number> {
        return await this.repository.count({
            where: { followerId: profileId },
        });
    }

    /**
     * Get mutual followers (users who follow each other).
     * @param profileId The ID of the profile.
     */
    async getMutualFollowers(profileId: string): Promise<string[]> {
        const following = await this.repository.find({
            where: { followerId: profileId },
            select: ['followingId'],
        });

        const followingIds = following.map(f => f.followingId);
        
        if (followingIds.length === 0) return [];

        const mutualFollows = await this.repository
            .createQueryBuilder('follow')
            .where('follow.followerId IN (:...followingIds)', { followingIds })
            .andWhere('follow.followingId = :profileId', { profileId })
            .select('follow.followerId')
            .getMany();

        return mutualFollows.map(f => f.followerId);
    }

    /**
     * Batch check if a profile is following multiple profiles.
     * @param followerId The ID of the follower.
     * @param followingIds Array of profile IDs to check.
     */
    async batchCheckFollowing(followerId: string, followingIds: string[]): Promise<Map<string, boolean>> {
        if (followingIds.length === 0) return new Map();

        const follows = await this.repository.find({
            where: { followerId },
            select: ['followingId'],
        });

        const followingSet = new Set(follows.map(f => f.followingId));
        const result = new Map<string, boolean>();
        
        followingIds.forEach(id => {
            result.set(id, followingSet.has(id));
        });

        return result;
    }

    /**
     * Get followers with pagination
     * @param profileId The ID of the profile
     * @param page Page number
     * @param limit Items per page
     */
    async getFollowers(profileId: string, page: number = 1, limit: number = 20): Promise<{ followers: Follow[]; total: number }> {
        const skip = (page - 1) * limit;
        
        const [followers, total] = await this.repository.findAndCount({
            where: { followingId: profileId },
            relations: ['follower', 'follower.user'],
            skip,
            take: limit,
            order: { createdAt: 'DESC' }
        });

        return { followers, total };
    }

    /**
     * Check if two users are mutual followers
     * @param userId1 First user ID
     * @param userId2 Second user ID
     */
    async areMutualFollowers(userId1: string, userId2: string): Promise<boolean> {
        const user1FollowsUser2 = await this.isFollowing(userId1, userId2);
        const user2FollowsUser1 = await this.isFollowing(userId2, userId1);
        
        return user1FollowsUser2 && user2FollowsUser1;
    }

    async getWhomIFollow(profileId: string): Promise<Follow[]> {
        return await this.repository.find({
            where: { followerId: profileId },
            select: ['followingId'],
            order: { createdAt: 'DESC' },
        });
    }
}