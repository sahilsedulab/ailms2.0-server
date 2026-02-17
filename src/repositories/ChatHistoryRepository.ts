import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { ChatHistory } from '../entities/ChatHistory';

export class ChatHistoryRepository {
    private repository: Repository<ChatHistory>;

    constructor() {
        this.repository = AppDataSource.getRepository(ChatHistory);
    }

    /**
     * Find all chat histories for a user
     */
    async findByUserId(userId: string, includeArchived: boolean = false): Promise<ChatHistory[]> {
        const query = this.repository
            .createQueryBuilder('chat')
            .where('chat.userId = :userId', { userId })
            .orderBy('chat.lastUpdated', 'DESC');

        if (!includeArchived) {
            query.andWhere('chat.isArchived = :isArchived', { isArchived: false });
        }

        return await query.getMany();
    }

    /**
     * Find a specific chat history by ID
     */
    async findById(id: string): Promise<ChatHistory | null> {
        return await this.repository.findOne({ where: { id } });
    }

    /**
     * Create a new chat history
     */
    async create(data: Partial<ChatHistory>): Promise<ChatHistory> {
        const chatHistory = this.repository.create(data);
        return await this.repository.save(chatHistory);
    }

    /**
     * Update an existing chat history
     */
    async update(id: string, data: Partial<ChatHistory>): Promise<ChatHistory | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }

    /**
     * Delete a chat history
     */
    async delete(id: string): Promise<void> {
        await this.repository.delete(id);
    }

    /**
     * Archive a chat history (soft delete)
     */
    async archive(id: string): Promise<ChatHistory | null> {
        await this.repository.update(id, { isArchived: true });
        return await this.findById(id);
    }

    /**
     * Get chat histories by type
     */
    async findByType(userId: string, chatType: string): Promise<ChatHistory[]> {
        return await this.repository.find({
            where: { userId, chatType, isArchived: false },
            order: { lastUpdated: 'DESC' }
        });
    }

    /**
     * Get recent chat histories (last N)
     */
    async findRecent(userId: string, limit: number = 10): Promise<ChatHistory[]> {
        return await this.repository.find({
            where: { userId, isArchived: false },
            order: { lastUpdated: 'DESC' },
            take: limit
        });
    }

    /**
     * Update messages in a chat history
     */
    async updateMessages(id: string, messages: any[]): Promise<ChatHistory | null> {
        await this.repository.update(id, { 
            messages,
            lastUpdated: new Date()
        });
        return await this.findById(id);
    }

    /**
     * Count total chats for a user
     */
    async countByUserId(userId: string): Promise<number> {
        return await this.repository.count({
            where: { userId, isArchived: false }
        });
    }

    /**
     * Search chat histories by title or content
     */
    async search(userId: string, searchTerm: string): Promise<ChatHistory[]> {
        return await this.repository
            .createQueryBuilder('chat')
            .where('chat.userId = :userId', { userId })
            .andWhere('chat.isArchived = :isArchived', { isArchived: false })
            .andWhere('(chat.title LIKE :searchTerm OR CAST(chat.messages AS CHAR) LIKE :searchTerm)', {
                searchTerm: `%${searchTerm}%`
            })
            .orderBy('chat.lastUpdated', 'DESC')
            .getMany();
    }
}
