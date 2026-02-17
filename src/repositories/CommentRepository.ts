import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Comment } from '../entities/Comment';

export class CommentRepository {
    private repository: Repository<Comment>;

    constructor() {
        this.repository = AppDataSource.getRepository(Comment);
    }

    async create(commentData: Partial<Comment>): Promise<Comment> {
        const comment = this.repository.create(commentData);
        return await this.repository.save(comment);
    }

    async findById(id: string): Promise<Comment | null> {
        return await this.repository.findOne({
            where: { id, isActive: 1 },
            relations: [
                'user', 
                'user.user',
                'replies',
                'replies.user',
                'replies.user.user'
            ]
        });
    }

    async findByPostId(postId: string, limit: number = 20, offset: number = 0): Promise<Comment[]> {
        return await this.repository.find({
            where: { postId, isActive: 1 },
            relations: [
                'user', 
                'user.user',
                'replies',
                'replies.user',
                'replies.user.user'
            ],
            order: { createdAt: 'DESC' },
            take: limit,
            skip: offset
        });
    }

    async update(id: string, commentData: Partial<Comment>): Promise<Comment | null> {
        await this.repository.update(id, commentData);
        return await this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.repository.update(id, { isActive: 0 });
        return result.affected !== 0;
    }

    async countByPostId(postId: string): Promise<number> {
        return await this.repository.count({ 
            where: { postId, isActive: 1 } 
        });
    }

    async incrementRepliesCount(id: string): Promise<void> {
        await this.repository.increment({ id }, 'repliesCount', 1);
    }

    async decrementRepliesCount(id: string): Promise<void> {
        await this.repository.decrement({ id }, 'repliesCount', 1);
    }

    async incrementLikesCount(id: string): Promise<void> {
        await this.repository.increment({ id }, 'likesCount', 1);
    }

    async decrementLikesCount(id: string): Promise<void> {
        await this.repository.decrement({ id }, 'likesCount', 1);
    }

    async getUserCommentCount(userId: string): Promise<number> {
        return await this.repository.count({
            where: { userId, isActive: 1 }
        });
    }

    async getUserPostCommentCount(userId: string, postId: string): Promise<number> {
        return await this.repository.count({
            where: { userId, postId, isActive: 1 }
        });
    }

    async getPostCommentCount(postId: string): Promise<number> {
        return await this.repository.count({
            where: { postId, isActive: 1 }
        });
    }

    async getUserReceivedCommentsCount(userId: string): Promise<number> {
        // This requires joining with posts to find comments on user's posts
        return await this.repository
            .createQueryBuilder('comment')
            .innerJoin('comment.post', 'post')
            .where('post.authorId = :userId', { userId })
            .andWhere('comment.isActive = 1')
            .getCount();
    }

    async isFirstCommentOnPost(userId: string, postId: string): Promise<boolean> {
        const existingComments = await this.repository.count({
            where: { userId, postId, isActive: 1 }
        });
        return existingComments === 0;
    }
}

export default new CommentRepository();
