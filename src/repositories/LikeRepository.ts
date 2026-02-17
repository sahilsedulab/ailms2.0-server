import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Like, LikeableType } from '../entities/Like';

export class LikeRepository {
    private repository: Repository<Like>;

    constructor() {
        this.repository = AppDataSource.getRepository(Like);
    }

    async create(likeData: Partial<Like>): Promise<Like> {
        const like = this.repository.create(likeData);
        return await this.repository.save(like);
    }

    // Generic method to find like by type, id, and user
    async findByLikeableAndUser(
        likeableType: LikeableType,
        likeableId: string,
        userId: string
    ): Promise<Like | null> {
        return await this.repository.findOne({
            where: { likeableType, likeableId, userId }
        });
    }

    // Legacy method for backward compatibility
    async findByPostAndUser(postId: string, userId: string): Promise<Like | null> {
        return await this.findByLikeableAndUser(LikeableType.POST, postId, userId);
    }

    async findByCommentAndUser(commentId: string, userId: string): Promise<Like | null> {
        return await this.findByLikeableAndUser(LikeableType.COMMENT, commentId, userId);
    }

    async findByReplyAndUser(replyId: string, userId: string): Promise<Like | null> {
        return await this.findByLikeableAndUser(LikeableType.REPLY, replyId, userId);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.repository.delete(id);
        return result.affected !== 0;
    }

    // Generic delete method
    async deleteByLikeableAndUser(
        likeableType: LikeableType,
        likeableId: string,
        userId: string
    ): Promise<boolean> {
        const result = await this.repository.delete({ likeableType, likeableId, userId });
        return result.affected !== 0;
    }

    // Legacy method for backward compatibility
    async deleteByPostAndUser(postId: string, userId: string): Promise<boolean> {
        return await this.deleteByLikeableAndUser(LikeableType.POST, postId, userId);
    }

    async deleteByCommentAndUser(commentId: string, userId: string): Promise<boolean> {
        return await this.deleteByLikeableAndUser(LikeableType.COMMENT, commentId, userId);
    }

    async deleteByReplyAndUser(replyId: string, userId: string): Promise<boolean> {
        return await this.deleteByLikeableAndUser(LikeableType.REPLY, replyId, userId);
    }

    // Generic find by likeable
    async findByLikeable(likeableType: LikeableType, likeableId: string): Promise<Like[]> {
        return await this.repository.find({
            where: { likeableType, likeableId },
            relations: ['user', 'user.user'],
            order: { createdAt: 'DESC' }
        });
    }

    // Legacy method for backward compatibility
    async findByPostId(postId: string): Promise<Like[]> {
        return await this.findByLikeable(LikeableType.POST, postId);
    }

    async findByCommentId(commentId: string): Promise<Like[]> {
        return await this.findByLikeable(LikeableType.COMMENT, commentId);
    }

    async findByReplyId(replyId: string): Promise<Like[]> {
        return await this.findByLikeable(LikeableType.REPLY, replyId);
    }

    // Generic count method
    async countByLikeable(likeableType: LikeableType, likeableId: string): Promise<number> {
        return await this.repository.count({ where: { likeableType, likeableId } });
    }

    // Legacy method for backward compatibility
    async countByPostId(postId: string): Promise<number> {
        return await this.countByLikeable(LikeableType.POST, postId);
    }

    async countByCommentId(commentId: string): Promise<number> {
        return await this.countByLikeable(LikeableType.COMMENT, commentId);
    }

    async countByReplyId(replyId: string): Promise<number> {
        return await this.countByLikeable(LikeableType.REPLY, replyId);
    }

    // Story-specific methods
    async findByStoryAndUser(storyId: string, userId: string): Promise<Like | null> {
        return await this.findByLikeableAndUser(LikeableType.STORY, storyId, userId);
    }

    async deleteByStoryAndUser(storyId: string, userId: string): Promise<boolean> {
        return await this.deleteByLikeableAndUser(LikeableType.STORY, storyId, userId);
    }

    async findByStoryId(storyId: string): Promise<Like[]> {
        return await this.findByLikeable(LikeableType.STORY, storyId);
    }

    async countByStoryId(storyId: string): Promise<number> {
        return await this.countByLikeable(LikeableType.STORY, storyId);
    }

    // Generic methods with pagination
    async findLike(
        likeableType: LikeableType,
        likeableId: string,
        userId: string
    ): Promise<Like | null> {
        return await this.findByLikeableAndUser(likeableType, likeableId, userId);
    }

    async createLike(data: {
        likeableType: LikeableType;
        likeableId: string;
        userId: string;
        postId?: string;
        commentId?: string;
        replyId?: string;
        storyId?: string;
    }): Promise<Like> {
        return await this.create(data);
    }

    async deleteLike(id: string): Promise<boolean> {
        return await this.delete(id);
    }

    async getLikes(
        likeableType: LikeableType,
        likeableId: string,
        page: number = 1,
        limit: number = 20
    ): Promise<{ likes: Like[]; total: number; page: number; totalPages: number }> {
        const skip = (page - 1) * limit;

        const [likes, total] = await this.repository.findAndCount({
            where: { likeableType, likeableId },
            relations: ['user', 'user.user'],
            order: { createdAt: 'DESC' },
            skip,
            take: limit
        });

        return {
            likes,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        };
    }

    async getUserLikeCount(userId: string): Promise<number> {
        return await this.repository.count({
            where: { userId }
        });
    }

    async getPostLikeCount(postId: string): Promise<number> {
        return await this.countByLikeable(LikeableType.POST, postId);
    }

    async getUserReceivedLikesCount(userId: string): Promise<number> {
        // This requires joining with posts to find likes on user's posts
        return await this.repository
            .createQueryBuilder('like')
            .innerJoin('like.post', 'post')
            .where('post.authorId = :userId', { userId })
            .andWhere('like.likeableType = :type', { type: LikeableType.POST })
            .getCount();
    }

    async getUserPostLikes(userId: string): Promise<Like[]> {
        return await this.repository.find({
            where: { 
                userId,
                likeableType: LikeableType.POST
            },
            relations: ['user', 'user.user'],
            order: { createdAt: 'DESC' }
        });
    }

    // Story engagement methods
    async getUserReceivedStoryLikesCount(userId: string): Promise<number> {
        // This requires joining with stories to find likes on user's stories
        return await this.repository
            .createQueryBuilder('like')
            .innerJoin('like.story', 'story')
            .where('story.studentProfileId = :userId', { userId })
            .andWhere('like.likeableType = :type', { type: LikeableType.STORY })
            .getCount();
    }

    async getStoryLikeCount(storyId: string): Promise<number> {
        return await this.countByLikeable(LikeableType.STORY, storyId);
    }
}

export default new LikeRepository();
