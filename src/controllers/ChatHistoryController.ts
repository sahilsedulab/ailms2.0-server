import { Request, Response } from 'express';
import { ChatHistoryRepository } from '../repositories/ChatHistoryRepository';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { param } from '../utils/param';

export class ChatHistoryController {
    private chatHistoryRepo = new ChatHistoryRepository();
    private userRepo = new UserRepository();

    /**
     * Helper to get internal User ID from Keycloak ID in token
     */
    private getInternalUserId = async (req: Request): Promise<string | null> => {
        const { keycloakId } = getUserFromToken(req);
        const user = await this.userRepo.findByKeycloakId(keycloakId);
        return user ? user.id : null;
    };

    /**
     * GET /api/chat-history
     * Get all chat histories for the current user
     */
    public getAllChats = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const includeArchived = req.query.includeArchived === 'true';
            const chatType = req.query.type as string | undefined;

            logger.info(`[ChatHistory] Fetching chats for userId: ${userId}, type: ${chatType || 'all'}`);

            let chats;
            if (chatType) {
                chats = await this.chatHistoryRepo.findByType(userId, chatType);
            } else {
                chats = await this.chatHistoryRepo.findByUserId(userId, includeArchived);
            }

            // SECURITY: Double-check all returned chats belong to this user
            const filteredChats = chats.filter(chat => chat.userId === userId);
            
            if (filteredChats.length !== chats.length) {
                logger.error(`[ChatHistory] SECURITY ISSUE: Found ${chats.length - filteredChats.length} chats not belonging to user ${userId}`);
            }

            logger.info(`[ChatHistory] Returning ${filteredChats.length} chats for userId: ${userId}`);

            return res.status(200).json({ success: true, data: filteredChats });
        } catch (error: any) {
            logger.error('Error fetching chat histories:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * GET /api/chat-history/recent
     * Get recent chat histories
     */
    public getRecentChats = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const limit = parseInt(req.query.limit as string) || 10;
            const chats = await this.chatHistoryRepo.findRecent(userId, limit);

            return res.status(200).json({ success: true, data: chats });
        } catch (error: any) {
            logger.error('Error fetching recent chats:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * GET /api/chat-history/:id
     * Get a specific chat history
     */
    public getChatById = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const chatId = param(req.params.id);
            const chat = await this.chatHistoryRepo.findById(chatId);

            if (!chat) {
                return res.status(404).json({ success: false, message: 'Chat not found' });
            }

            // Verify ownership
            if (chat.userId !== userId) {
                return res.status(403).json({ success: false, message: 'Unauthorized' });
            }

            return res.status(200).json({ success: true, data: chat });
        } catch (error: any) {
            logger.error('Error fetching chat:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * POST /api/chat-history
     * Create a new chat history
     */
    public createChat = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const { title, messages, chatType } = req.body;

            const chat = await this.chatHistoryRepo.create({
                userId,
                title: title || 'New Conversation',
                messages: messages || [],
                chatType: chatType || 'topic_plan',
                isArchived: false
            });

            return res.status(201).json({ success: true, data: chat });
        } catch (error: any) {
            logger.error('Error creating chat:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * PUT /api/chat-history/:id
     * Update a chat history
     */
    public updateChat = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const chatId = param(req.params.id);
            const chat = await this.chatHistoryRepo.findById(chatId);

            if (!chat) {
                return res.status(404).json({ success: false, message: 'Chat not found' });
            }

            // Verify ownership
            if (chat.userId !== userId) {
                return res.status(403).json({ success: false, message: 'Unauthorized' });
            }

            const { title, messages } = req.body;
            const updatedChat = await this.chatHistoryRepo.update(chatId, {
                title,
                messages,
                lastUpdated: new Date()
            });

            return res.status(200).json({ success: true, data: updatedChat });
        } catch (error: any) {
            logger.error('Error updating chat:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * PATCH /api/chat-history/:id/messages
     * Update only messages in a chat history
     */
    public updateMessages = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const chatId = param(req.params.id);
            const chat = await this.chatHistoryRepo.findById(chatId);

            if (!chat) {
                return res.status(404).json({ success: false, message: 'Chat not found' });
            }

            // Verify ownership
            if (chat.userId !== userId) {
                return res.status(403).json({ success: false, message: 'Unauthorized' });
            }

            const { messages } = req.body;
            const updatedChat = await this.chatHistoryRepo.updateMessages(chatId, messages);

            return res.status(200).json({ success: true, data: updatedChat });
        } catch (error: any) {
            logger.error('Error updating messages:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * DELETE /api/chat-history/:id
     * Delete a chat history
     */
    public deleteChat = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const chatId = param(req.params.id);
            const chat = await this.chatHistoryRepo.findById(chatId);

            if (!chat) {
                return res.status(404).json({ success: false, message: 'Chat not found' });
            }

            // Verify ownership
            if (chat.userId !== userId) {
                return res.status(403).json({ success: false, message: 'Unauthorized' });
            }

            await this.chatHistoryRepo.delete(chatId);

            return res.status(200).json({ success: true, message: 'Chat deleted successfully' });
        } catch (error: any) {
            logger.error('Error deleting chat:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * PATCH /api/chat-history/:id/archive
     * Archive a chat history
     */
    public archiveChat = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const chatId = param(req.params.id);
            const chat = await this.chatHistoryRepo.findById(chatId);

            if (!chat) {
                return res.status(404).json({ success: false, message: 'Chat not found' });
            }

            // Verify ownership
            if (chat.userId !== userId) {
                return res.status(403).json({ success: false, message: 'Unauthorized' });
            }

            const archivedChat = await this.chatHistoryRepo.archive(chatId);

            return res.status(200).json({ success: true, data: archivedChat });
        } catch (error: any) {
            logger.error('Error archiving chat:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * GET /api/chat-history/search
     * Search chat histories
     */
    public searchChats = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const searchTerm = req.query.q as string;
            if (!searchTerm) {
                return res.status(400).json({ success: false, message: 'Search term is required' });
            }

            const chats = await this.chatHistoryRepo.search(userId, searchTerm);

            return res.status(200).json({ success: true, data: chats });
        } catch (error: any) {
            logger.error('Error searching chats:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };

    /**
     * POST /api/chat-history/sync
     * Sync local chat histories with server
     */
    public syncChats = async (req: Request, res: Response): Promise<Response> => {
        try {
            const userId = await this.getInternalUserId(req);
            if (!userId) return res.status(404).json({ success: false, message: 'User not found' });

            const { localChats } = req.body;

            if (!Array.isArray(localChats)) {
                return res.status(400).json({ success: false, message: 'Invalid data format' });
            }

            logger.info(`[ChatHistory] Syncing ${localChats.length} local chats for userId: ${userId}`);

            // Get existing server chats - ONLY for this user
            const serverChats = await this.chatHistoryRepo.findByUserId(userId, false);
            
            // SECURITY: Verify all server chats belong to this user
            const invalidChats = serverChats.filter(chat => chat.userId !== userId);
            if (invalidChats.length > 0) {
                logger.error(`[ChatHistory] SECURITY ISSUE: Found ${invalidChats.length} chats not belonging to user ${userId}`);
                // Filter them out
                const validServerChats = serverChats.filter(chat => chat.userId === userId);
                const serverChatIds = new Set(validServerChats.map(c => c.id));
                
                // Continue with valid chats only
                const newChats = [];
                for (const localChat of localChats) {
                    if (!serverChatIds.has(localChat.id)) {
                        const created = await this.chatHistoryRepo.create({
                            id: localChat.id,
                            userId, // Force the correct userId
                            title: localChat.title,
                            messages: localChat.messages,
                            chatType: 'topic_plan',
                            createdAt: new Date(localChat.createdAt),
                            lastUpdated: new Date(localChat.lastUpdated)
                        });
                        newChats.push(created);
                    } else {
                        const serverChat = validServerChats.find(c => c.id === localChat.id);
                        if (serverChat && new Date(localChat.lastUpdated) > new Date(serverChat.lastUpdated)) {
                            await this.chatHistoryRepo.update(localChat.id, {
                                title: localChat.title,
                                messages: localChat.messages,
                                lastUpdated: new Date(localChat.lastUpdated)
                            });
                        }
                    }
                }

                // Return ONLY this user's chats
                const allChats = await this.chatHistoryRepo.findByUserId(userId, false);
                const userChats = allChats.filter(chat => chat.userId === userId);

                return res.status(200).json({ 
                    success: true, 
                    data: userChats,
                    synced: newChats.length 
                });
            }
            
            const serverChatIds = new Set(serverChats.map(c => c.id));

            // Create new chats that don't exist on server
            const newChats = [];
            for (const localChat of localChats) {
                if (!serverChatIds.has(localChat.id)) {
                    const created = await this.chatHistoryRepo.create({
                        id: localChat.id,
                        userId, // Force the correct userId
                        title: localChat.title,
                        messages: localChat.messages,
                        chatType: 'topic_plan',
                        createdAt: new Date(localChat.createdAt),
                        lastUpdated: new Date(localChat.lastUpdated)
                    });
                    newChats.push(created);
                } else {
                    // Update existing chat if local version is newer
                    const serverChat = serverChats.find(c => c.id === localChat.id);
                    if (serverChat && new Date(localChat.lastUpdated) > new Date(serverChat.lastUpdated)) {
                        await this.chatHistoryRepo.update(localChat.id, {
                            title: localChat.title,
                            messages: localChat.messages,
                            lastUpdated: new Date(localChat.lastUpdated)
                        });
                    }
                }
            }

            // Return ONLY this user's chats
            const allChats = await this.chatHistoryRepo.findByUserId(userId, false);
            const userChats = allChats.filter(chat => chat.userId === userId);

            logger.info(`[ChatHistory] Sync complete for userId: ${userId}, synced: ${newChats.length}, total: ${userChats.length}`);

            return res.status(200).json({ 
                success: true, 
                data: userChats,
                synced: newChats.length 
            });
        } catch (error: any) {
            logger.error('Error syncing chats:', error);
            return res.status(500).json({ success: false, message: error.message });
        }
    };
}
