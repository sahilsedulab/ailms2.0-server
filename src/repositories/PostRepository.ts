import { Repository, Between } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Post } from '../entities/Post';

export class PostRepository {
    private repository: Repository<Post>;

    constructor() {
        this.repository = AppDataSource.getRepository(Post);
    }

    async create(postData: Partial<Post>): Promise<Post> {
        const post = this.repository.create(postData);
        return await this.repository.save(post);
    }

    async findById(id: string): Promise<Post | null> {
        return await this.repository.findOne({ 
            where: { id, isActive: 1 },
            relations: [
                'author', 
                'author.user',
                'likes',
                'likes.user',
                'likes.user.user',
                'comments',
                'comments.user',
                'comments.user.user',
                'comments.replies',
                'comments.replies.user',
                'comments.replies.user.user'
            ]
        });
    }

    async findByAuthorId(authorId: string, limit: number = 20, offset: number = 0): Promise<Post[]> {
        return await this.repository.find({
            where: { authorId, isActive: 1 },
            relations: [
                'author', 
                'author.user',
                'likes',
                'likes.user',
                'likes.user.user',
                'comments',
                'comments.user',
                'comments.user.user'
            ],
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset
        });
    }

    async findAll(limit: number = 20, offset: number = 0): Promise<Post[]> {
        return await this.repository.find({
            where: { isActive: 1 },
            relations: [
                'author', 
                'author.user',
                'likes',
                'likes.user',
                'likes.user.user',
                'comments',
                'comments.user',
                'comments.user.user'
            ],
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset
        });
    }

    async update(id: string, postData: Partial<Post>): Promise<Post | null> {
        await this.repository.update(id, postData);
        return await this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.repository.update(id, { isActive: 0 });
        return result.affected !== 0;
    }

    async incrementLikesCount(id: string): Promise<void> {
        await this.repository.increment({ id }, 'likesCount', 1);
    }

    async decrementLikesCount(id: string): Promise<void> {
        await this.repository.decrement({ id }, 'likesCount', 1);
    }

    async incrementCommentsCount(id: string): Promise<void> {
        await this.repository.increment({ id }, 'commentsCount', 1);
    }

    async decrementCommentsCount(id: string): Promise<void> {
        await this.repository.decrement({ id }, 'commentsCount', 1);
    }

    async getUserPostCount(userId: string): Promise<number> {
        return await this.repository.count({
            where: { authorId: userId, isActive: 1 }
        });
    }

    async getUserPostCountToday(userId: string): Promise<number> {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        return await this.repository.count({
            where: { 
                authorId: userId, 
                isActive: 1,
                createdAt: Between(today, tomorrow)
            }
        });
    }

    // Post engagement methods for achievements
    async getUserReceivedLikesCount(userId: string): Promise<number> {
        // Count total likes received across all user's posts
        const result = await this.repository
            .createQueryBuilder('post')
            .select('SUM(post.likesCount)', 'totalLikes')
            .where('post.authorId = :userId', { userId })
            .andWhere('post.isActive = 1')
            .getRawOne();
        
        return parseInt(result.totalLikes) || 0;
    }

    async getUserReceivedCommentsCount(userId: string): Promise<number> {
        // Count total comments received across all user's posts
        const result = await this.repository
            .createQueryBuilder('post')
            .select('SUM(post.commentsCount)', 'totalComments')
            .where('post.authorId = :userId', { userId })
            .andWhere('post.isActive = 1')
            .getRawOne();
        
        return parseInt(result.totalComments) || 0;
    }

    async getPostEngagementCount(postId: string): Promise<number> {
        // Get likes + comments for a specific post
        const post = await this.repository.findOne({
            where: { id: postId, isActive: 1 },
            select: ['likesCount', 'commentsCount']
        });
        
        if (!post) return 0;
        return (post.likesCount || 0) + (post.commentsCount || 0);
    }
}

export default new PostRepository();
