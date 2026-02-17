import { Request, Response } from 'express';
import logger from '../utils/logger';
import { ChatRepository } from '../repositories/ChatRepository';
import { UserRepository } from '../repositories/UserRepository';
import { getIO } from "../sockets/socket";
import { getUserFromToken } from '../middlewares/rbac';
import { RBACHelper } from '../utils/rbacHelper';
import { getRelativeFilePath } from '../utils/uploadPaths';

const chatRepository = new ChatRepository();
const userRepository = new UserRepository();

export class ChatController {
    public async sendMessage(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'User not found' });
            }

            const { senderId, receiverId, message } = req.body;
            const file = req.file;

            if (!senderId || !receiverId) {
                return res.status(400).json({ message: "Missing required fields" });
            }

            // Verify the sender is the authenticated user
            if (senderId !== currentUser.id) {
                return res.status(403).json({ message: "Access denied: You can only send messages as yourself" });
            }

            if (!message && !file) {
                return res.status(400).json({ message: "Message or image is required" });
            }

            const sender = await userRepository.findById(senderId);
            const receiver = await userRepository.findById(receiverId);

            if (!sender || !receiver) {
                return res.status(404).json({ message: "Sender or receiver not found" });
            }

            // Check if user can view the receiver (basic access control)
            if (!RBACHelper.canViewUser(currentUser, receiver)) {
                return res.status(403).json({ 
                    message: "Access denied: You cannot send messages to this user" 
                });
            }

            let mediaUrl: string | undefined;
            let mediaType: 'image' | 'video' | undefined;

            if (file) {
                mediaType = file.mimetype.startsWith('image') ? 'image' : 'video';
                mediaUrl = getRelativeFilePath('chats-images', file.filename);
            }
            
            const savedMessage = await chatRepository.create({
                sender,
                receiver,
                message: message || null,
                mediaUrl,
                mediaType
            });

            if (!savedMessage || !savedMessage.id) {
                return res.status(500).json({ message: "Message could not be saved"});
            }

            const io = getIO();

            io.to(receiver.id).emit("receive_message", {
                id: savedMessage.id,
                senderId: sender.id,
                receiverId: receiver.id,
                message: savedMessage.message,
                mediaUrl: savedMessage.mediaUrl,
                mediaType: savedMessage.mediaType,
                createdAt: savedMessage.createdAt,
            });

            logger.info("Message sent", {
                sender: sender.email,
                receiver: receiver.email,
                message
            });

            return res.status(201).json({
                message: "Message sent successfully",
                data: savedMessage
            });

        } catch (error) {
            logger.error("Error sending message", error);
            return res.status(500).json({ message: "Internal server error" });
        }
    }

    public async getChatHistory(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'User not found' });
            }

            const { user1, user2 } = req.params;

            // Verify the current user is one of the participants
            if (currentUser.id !== user1 && currentUser.id !== user2) {
                return res.status(403).json({ 
                    message: "Access denied: You can only view your own chat history" 
                });
            }

            const history = await chatRepository.getChatHistory(user1 as string, user2 as string);

            logger.info("Chat history fetched", {
                user1,
                user2,
                count: history.length
            });

            return res.status(200).json({
                count: history.length,
                data: history
            });

        } catch (error) {
            logger.error("Error fetching chat history", error);
            return res.status(500).json({ message: "Internal server error" });
        }
    }

    public async getConversations(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'User not found' });
            }

            const { userId } = req.params;

            // Verify the user is requesting their own conversations
            if (currentUser.id !== userId) {
                return res.status(403).json({ 
                    message: "Access denied: You can only view your own conversations" 
                });
            }

            const conversations = await chatRepository.getConversations(userId);

            logger.info("Conversations fetched", {
                userId,
                count: conversations.length
            });

            return res.status(200).json({
                count: conversations.length,
                data: conversations
            });

        } catch (error) {
            logger.error("Error fetching conversations", error);
            return res.status(500).json({ message: "Internal server error" });
        }
    }

    public async markAsRead(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                return res.status(404).json({ message: 'User not found' });
            }

            const { senderId, receiverId } = req.body;

            if (!senderId || !receiverId) {
                return res.status(400).json({ message: "Missing required fields" });
            }

            // Verify the current user is the receiver
            if (currentUser.id !== receiverId) {
                return res.status(403).json({ 
                    message: "Access denied: You can only mark your own messages as read" 
                });
            }

            const updated = await chatRepository.markAsRead(senderId, receiverId);

            logger.info("Messages marked as read", {
                senderId,
                receiverId,
                updated
            });

            return res.status(200).json({
                message: "Messages marked as read",
                success: updated
            });

        } catch (error) {
            logger.error("Error marking messages read", error);
            return res.status(500).json({ message: "Internal server error" });
        }
    }
}
