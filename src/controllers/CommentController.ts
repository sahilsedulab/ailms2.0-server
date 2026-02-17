import { Request, Response } from 'express';
import { CommentRepository } from '../repositories/CommentRepository';
import { PostRepository } from '../repositories/PostRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { UserRepository } from '../repositories/UserRepository';
import { ReplyRepository } from '../repositories/ReplyRepository';
import { ActivityService } from '../services/ActivityService';
import AchievementTriggers from '../utils/achievementTriggers';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { param } from '../utils/param';

const commentRepository = new CommentRepository();
const postRepository = new PostRepository();
const studentProfileRepository = new StudentProfileRepository();
const userRepository = new UserRepository();
const replyRepository = new ReplyRepository();
const activityService = new ActivityService();

export class CommentController {

    /**
     * Create a comment
     * POST /api/posts/:postId/comments
     */
    public async createComment(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can comment' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const post = await postRepository.findById(postId);
            if (!post) {
                return res.status(404).json({ message: 'Post not found' });
            }

            const commentData = {
                postId,
                userId: profile.id,
                content: req.body.content
            };

            const comment = await commentRepository.create(commentData);
            await postRepository.incrementCommentsCount(postId);

            // Create activity for post author
            await activityService.createCommentActivity(postId, post.authorId, profile.id, comment.id);

            // Check and emit achievement events for post comment
            try {
                // Get post author's user ID for achievement
                const postAuthorProfile = await studentProfileRepository.findById(post.authorId);
                if (postAuthorProfile) {
                    const postAuthorUser = await userRepository.findById(postAuthorProfile.userId);
                    if (postAuthorUser) {
                        await AchievementTriggers.triggerPostCommentReceived(postAuthorUser.id, postId, user.id);
                    }
                }
                
                logger.info('Post comment achievement trigger completed', {
                    commenterId: user.id,
                    postId,
                    commentId: comment.id,
                    postAuthorId: post.authorId
                });
            } catch (achievementError) {
                // Log achievement error but don't fail the comment creation
                logger.error('Error triggering post comment achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    userId: user.id,
                    postId,
                    commentId: comment.id
                });
            }

            logger.info('Comment created', {
                userId: user.id,
                postId,
                commentId: comment.id
            });

            return res.status(201).json({
                message: 'Comment created successfully',
                comment
            });

        } catch (error) {
            logger.error('Error creating comment:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get comments for a post
     * GET /api/posts/:postId/comments
     */
    public async getCommentsByPost(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);
            const limit = parseInt(req.query.limit as string) || 20;
            const offset = parseInt(req.query.offset as string) || 0;

            const comments = await commentRepository.findByPostId(postId, limit, offset);

            // Enhance comments with complete user and reply data
            const enhancedComments = comments.map(comment => ({
                id: comment.id,
                postId: comment.postId,
                userId: comment.userId,
                content: comment.content,
                repliesCount: comment.repliesCount,
                isActive: comment.isActive,
                createdAt: comment.createdAt,
                updatedAt: comment.updatedAt,
                user: {
                    id: comment.user?.id,
                    userId: comment.user?.userId,
                    fullname: comment.user?.user?.fullname || 'Unknown',
                    email: comment.user?.user?.email,
                    profilePicture: comment.user?.profilePicture,
                    bio: comment.user?.bio,
                    city: comment.user?.city,
                    state: comment.user?.state,
                    country: comment.user?.country
                },
                replies: comment.replies?.map(reply => ({
                    id: reply.id,
                    commentId: reply.commentId,
                    userId: reply.userId,
                    content: reply.content,
                    isActive: reply.isActive,
                    createdAt: reply.createdAt,
                    updatedAt: reply.updatedAt,
                    user: {
                        id: reply.user?.id,
                        userId: reply.user?.userId,
                        fullname: reply.user?.user?.fullname || 'Unknown',
                        email: reply.user?.user?.email,
                        profilePicture: reply.user?.profilePicture,
                        bio: reply.user?.bio,
                        city: reply.user?.city,
                        state: reply.user?.state,
                        country: reply.user?.country
                    }
                })) || []
            }));

            return res.status(200).json({
                count: enhancedComments.length,
                comments: enhancedComments
            });

        } catch (error) {
            logger.error('Error fetching comments:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update a comment
     * PUT /api/comments/:commentId
     */
    public async updateComment(req: Request, res: Response): Promise<Response> {
        try {
            const commentId = param(req.params.commentId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const comment = await commentRepository.findById(commentId);
            if (!comment) {
                return res.status(404).json({ message: 'Comment not found' });
            }

            // Check if user is the author
            if (comment.userId !== profile.id) {
                return res.status(403).json({ message: 'You can only update your own comments' });
            }

            const updatedComment = await commentRepository.update(commentId, {
                content: req.body.content
            });

            logger.info('Comment updated', {
                userId: user.id,
                commentId
            });

            return res.status(200).json({
                message: 'Comment updated successfully',
                comment: updatedComment
            });

        } catch (error) {
            logger.error('Error updating comment:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Delete a comment
     * DELETE /api/comments/:commentId
     */
    public async deleteComment(req: Request, res: Response): Promise<Response> {
        try {
            const commentId = param(req.params.commentId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const comment = await commentRepository.findById(commentId);
            if (!comment) {
                return res.status(404).json({ message: 'Comment not found' });
            }

            // Check if user is the author
            if (comment.userId !== profile.id) {
                return res.status(403).json({ message: 'You can only delete your own comments' });
            }

            await commentRepository.delete(commentId);
            await postRepository.decrementCommentsCount(comment.postId);

            logger.info('Comment deleted', {
                userId: user.id,
                commentId
            });

            return res.status(200).json({ message: 'Comment deleted successfully' });

        } catch (error) {
            logger.error('Error deleting comment:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Create a reply to a comment
     * POST /api/comments/:commentId/replies
     */
    public async createReply(req: Request, res: Response): Promise<Response> {
        try {
            const commentId = param(req.params.commentId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can reply' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const comment = await commentRepository.findById(commentId);
            if (!comment) {
                return res.status(404).json({ message: 'Comment not found' });
            }

            const replyData = {
                commentId,
                userId: profile.id,
                content: req.body.content
            };

            const reply = await replyRepository.create(replyData);
            await commentRepository.incrementRepliesCount(commentId);

            // Create activity for comment author
            await activityService.createReplyActivity(comment.postId, commentId, comment.userId, profile.id);

            logger.info('Reply created', {
                userId: user.id,
                commentId,
                replyId: reply.id
            });

            return res.status(201).json({
                message: 'Reply created successfully',
                reply
            });

        } catch (error) {
            logger.error('Error creating reply:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get replies for a comment
     * GET /api/comments/:commentId/replies
     */
    public async getRepliesByComment(req: Request, res: Response): Promise<Response> {
        try {
            const commentId = param(req.params.commentId);
            const limit = parseInt(req.query.limit as string) || 20;
            const offset = parseInt(req.query.offset as string) || 0;

            const replies = await replyRepository.findByCommentId(commentId, limit, offset);

            // Enhance replies with complete user data
            const enhancedReplies = replies.map(reply => ({
                id: reply.id,
                commentId: reply.commentId,
                userId: reply.userId,
                content: reply.content,
                isActive: reply.isActive,
                createdAt: reply.createdAt,
                updatedAt: reply.updatedAt,
                user: {
                    id: reply.user?.id,
                    userId: reply.user?.userId,
                    fullname: reply.user?.user?.fullname || 'Unknown',
                    email: reply.user?.user?.email,
                    profilePicture: reply.user?.profilePicture,
                    bio: reply.user?.bio,
                    city: reply.user?.city,
                    state: reply.user?.state,
                    country: reply.user?.country
                }
            }));

            return res.status(200).json({
                count: enhancedReplies.length,
                replies: enhancedReplies
            });

        } catch (error) {
            logger.error('Error fetching replies:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update a reply
     * PUT /api/replies/:replyId
     */
    public async updateReply(req: Request, res: Response): Promise<Response> {
        try {
            const replyId = param(req.params.replyId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const reply = await replyRepository.findById(replyId);
            if (!reply) {
                return res.status(404).json({ message: 'Reply not found' });
            }

            // Check if user is the author
            if (reply.userId !== profile.id) {
                return res.status(403).json({ message: 'You can only update your own replies' });
            }

            const updatedReply = await replyRepository.update(replyId, {
                content: req.body.content
            });

            logger.info('Reply updated', {
                userId: user.id,
                replyId
            });

            return res.status(200).json({
                message: 'Reply updated successfully',
                reply: updatedReply
            });

        } catch (error) {
            logger.error('Error updating reply:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Delete a reply
     * DELETE /api/replies/:replyId
     */
    public async deleteReply(req: Request, res: Response): Promise<Response> {
        try {
            const replyId = param(req.params.replyId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const reply = await replyRepository.findById(replyId);
            if (!reply) {
                return res.status(404).json({ message: 'Reply not found' });
            }

            // Check if user is the author
            if (reply.userId !== profile.id) {
                return res.status(403).json({ message: 'You can only delete your own replies' });
            }

            await replyRepository.delete(replyId);
            await commentRepository.decrementRepliesCount(reply.commentId);

            logger.info('Reply deleted', {
                userId: user.id,
                replyId
            });

            return res.status(200).json({ message: 'Reply deleted successfully' });

        } catch (error) {
            logger.error('Error deleting reply:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Like a comment
     * POST /api/comments/:commentId/like
     */
    public async likeComment(req: Request, res: Response): Promise<Response> {
        try {
            const commentId = param(req.params.commentId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can like comments' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const comment = await commentRepository.findById(commentId);
            if (!comment) {
                return res.status(404).json({ message: 'Comment not found' });
            }

            // Check if already liked
            const { LikeRepository } = await import('../repositories/LikeRepository');
            const { LikeableType } = await import('../entities/Like');
            const likeRepository = new LikeRepository();
            
            const existingLike = await likeRepository.findByCommentAndUser(commentId, profile.id);
            if (existingLike) {
                return res.status(409).json({ message: 'You already liked this comment' });
            }

            // Create like
            const like = await likeRepository.create({
                likeableType: LikeableType.COMMENT,
                likeableId: commentId,
                commentId: commentId,
                userId: profile.id
            });

            // Increment likes count
            await commentRepository.incrementLikesCount(commentId);

            // Create activity for comment author (if not liking own comment)
            if (comment.userId !== profile.id) {
                await activityService.createCommentLikeActivity(
                    comment.postId,
                    commentId,
                    comment.userId,
                    profile.id
                );
            }

            logger.info('Comment liked', {
                userId: user.id,
                commentId,
                likeId: like.id
            });

            return res.status(201).json({
                message: 'Comment liked successfully',
                like
            });

        } catch (error) {
            logger.error('Error liking comment:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Unlike a comment
     * DELETE /api/comments/:commentId/like
     */
    public async unlikeComment(req: Request, res: Response): Promise<Response> {
        try {
            const commentId = param(req.params.commentId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can unlike comments' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const { LikeRepository } = await import('../repositories/LikeRepository');
            const likeRepository = new LikeRepository();

            const deleted = await likeRepository.deleteByCommentAndUser(commentId, profile.id);
            if (!deleted) {
                return res.status(404).json({ message: 'Like not found' });
            }

            // Decrement likes count
            await commentRepository.decrementLikesCount(commentId);

            logger.info('Comment unliked', {
                userId: user.id,
                commentId
            });

            return res.status(200).json({ message: 'Comment unliked successfully' });

        } catch (error) {
            logger.error('Error unliking comment:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Like a reply
     * POST /api/replies/:replyId/like
     */
    public async likeReply(req: Request, res: Response): Promise<Response> {
        try {
            const replyId = param(req.params.replyId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can like replies' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const reply = await replyRepository.findById(replyId);
            if (!reply) {
                return res.status(404).json({ message: 'Reply not found' });
            }

            // Check if already liked
            const { LikeRepository } = await import('../repositories/LikeRepository');
            const { LikeableType } = await import('../entities/Like');
            const likeRepository = new LikeRepository();
            
            const existingLike = await likeRepository.findByReplyAndUser(replyId, profile.id);
            if (existingLike) {
                return res.status(409).json({ message: 'You already liked this reply' });
            }

            // Create like
            const like = await likeRepository.create({
                likeableType: LikeableType.REPLY,
                likeableId: replyId,
                replyId: replyId,
                userId: profile.id
            });

            // Increment likes count
            await replyRepository.incrementLikesCount(replyId);

            // Get comment to find post
            const comment = await commentRepository.findById(reply.commentId);
            
            // Create activity for reply author (if not liking own reply)
            if (reply.userId !== profile.id && comment) {
                await activityService.createReplyLikeActivity(
                    comment.postId,
                    reply.commentId,
                    replyId,
                    reply.userId,
                    profile.id
                );
            }

            logger.info('Reply liked', {
                userId: user.id,
                replyId,
                likeId: like.id
            });

            return res.status(201).json({
                message: 'Reply liked successfully',
                like
            });

        } catch (error) {
            logger.error('Error liking reply:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Unlike a reply
     * DELETE /api/replies/:replyId/like
     */
    public async unlikeReply(req: Request, res: Response): Promise<Response> {
        try {
            const replyId = param(req.params.replyId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can unlike replies' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const { LikeRepository } = await import('../repositories/LikeRepository');
            const likeRepository = new LikeRepository();

            const deleted = await likeRepository.deleteByReplyAndUser(replyId, profile.id);
            if (!deleted) {
                return res.status(404).json({ message: 'Like not found' });
            }

            // Decrement likes count
            await replyRepository.decrementLikesCount(replyId);

            logger.info('Reply unliked', {
                userId: user.id,
                replyId
            });

            return res.status(200).json({ message: 'Reply unliked successfully' });

        } catch (error) {
            logger.error('Error unliking reply:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}
