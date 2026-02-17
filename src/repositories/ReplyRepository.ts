import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Reply } from '../entities/Reply';

export class ReplyRepository {
    private repository: Repository<Reply>;

    constructor() {
        this.repository = AppDataSource.getRepository(Reply);
    }

    async create(replyData: Partial<Reply>): Promise<Reply> {
        const reply = this.repository.create(replyData);
        return await this.repository.save(reply);
    }

    async findById(id: string): Promise<Reply | null> {
        return await this.repository.findOne({
            where: { id, isActive: 1 },
            relations: ['user', 'user.user']
        });
    }

    async findByCommentId(commentId: string, limit: number = 20, offset: number = 0): Promise<Reply[]> {
        return await this.repository.find({
            where: { commentId, isActive: 1 },
            relations: ['user', 'user.user'],
            order: { createdAt: 'ASC' },
            take: limit,
            skip: offset
        });
    }

    async update(id: string, replyData: Partial<Reply>): Promise<Reply | null> {
        await this.repository.update(id, replyData);
        return await this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.repository.update(id, { isActive: 0 });
        return result.affected !== 0;
    }

    async countByCommentId(commentId: string): Promise<number> {
        return await this.repository.count({ 
            where: { commentId, isActive: 1 } 
        });
    }

    async incrementLikesCount(id: string): Promise<void> {
        await this.repository.increment({ id }, 'likesCount', 1);
    }

    async decrementLikesCount(id: string): Promise<void> {
        await this.repository.decrement({ id }, 'likesCount', 1);
    }
}
