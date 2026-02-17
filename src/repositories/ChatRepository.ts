import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { ChatMessage } from "../entities/ChatMessage";

export class ChatRepository {
    private repository: Repository<ChatMessage>;

    constructor() {
        this.repository = AppDataSource.getRepository(ChatMessage);
    }

    /** CREATE MESSAGE */
    async create(data: Partial<ChatMessage>): Promise<ChatMessage> {
        const msg = this.repository.create(data);
        return await this.repository.save(msg);
    }

    /** GET MESSAGE BY ID */
    async findById(id: string): Promise<ChatMessage | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ["sender", "receiver"]
        });
    }

    /** GET CHAT HISTORY BETWEEN TWO USERS */
    async getChatHistory(user1: string, user2: string): Promise<ChatMessage[]> {
        return await this.repository.find({
            where: [
                { sender: { id: user1 }, receiver: { id: user2 } },
                { sender: { id: user2 }, receiver: { id: user1 } },
            ],
            relations: ["sender", "receiver"],
            order: { createdAt: "ASC" }
        });
    }

    /** GET ALL MESSAGES OF ONE USER (ALL CONVERSATIONS) */
    async getConversations(userId: string): Promise<ChatMessage[]> {
        return await this.repository.find({
            where: [
                { sender: { id: userId } },
                { receiver: { id: userId } },
            ],
            relations: ["sender", "receiver"],
            order: { createdAt: "DESC" }
        });
    }

    /** MARK ALL MESSAGES AS READ */
    async markAsRead(senderId: string, receiverId: string): Promise<boolean> {
        const result = await this.repository.update(
            { sender: { id: senderId }, receiver: { id: receiverId }, isRead: 0 },
            { isRead: 1 }
        );

        return result.affected !== 0;
    }

    /** COUNT UNREAD MESSAGES FOR A USER */
    async countUnread(receiverId: string, senderId: string): Promise<number> {
        return await this.repository.count({
            where: {
                receiver: { id: receiverId },
                sender: { id: senderId },
                isRead: 0
            }
        });
    }
}
