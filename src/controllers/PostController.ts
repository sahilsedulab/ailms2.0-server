import { Request, Response } from 'express';
import { PostRepository } from '../repositories/PostRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { UserRepository } from '../repositories/UserRepository';
import { LikeRepository } from '../repositories/LikeRepository';
import { CommentRepository } from '../repositories/CommentRepository';
import { ActivityService } from '../services/ActivityService';
import YouTubeUploadService from '../services/YouTubeUploadService';
import AchievementTriggers from '../utils/achievementTriggers';
import { getUserFromToken } from '../middlewares/rbac';
import { getRelativeFilePath } from '../utils/uploadPaths';
import logger from '../utils/logger';
import { param } from '../utils/param';

const postRepository = new PostRepository();
const studentProfileRepository = new StudentProfileRepository();
const userRepository = new UserRepository();
const likeRepository = new LikeRepository();
const commentRepository = new CommentRepository();
const activityService = new ActivityService();

export class PostController {

    /**
     * Create a post
     * POST /api/posts
     * Supports multipart/form-data for file uploads or application/json for text posts
     * Images: Stored locally
     * Videos: Uploaded to YouTube private channel
     */
    public async createPost(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can create posts' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Social profile not found. Please create a Social profile first.' });
            }

            // Handle file uploads
            let imageUrls: string[] = [];
            let videoUrl: string | undefined;
            let youtubeVideoId: string | undefined;
            let postType = req.body.type || 'text';

            // Check if files were uploaded
            if (req.files) {
                const files = req.files as { [fieldname: string]: Express.Multer.File[] };
                
                // Handle images - store locally
                if (files.images && files.images.length > 0) {
                    imageUrls = files.images.map(file => getRelativeFilePath('post-images', file.filename));
                    postType = 'image';
                }
                
                // Handle video - upload to YouTube
                if (files.video && files.video.length > 0) {
                    const videoFile = files.video[0];
                    try {
                        const uploadResult = await YouTubeUploadService.uploadVideoToYouTube(
                            videoFile.path,
                            {
                                title: req.body.videoTitle || `Post by ${user.fullname}`,
                                description: req.body.caption || 'Posted via AI LMS',
                                privacyStatus: 'unlisted',
                            }
                        );

                        youtubeVideoId = uploadResult.videoId;
                        videoUrl = uploadResult.youtubeUrl;
                        postType = imageUrls.length > 0 ? 'mixed' : 'video';

                        // Cleanup local video file after successful YouTube upload
                        YouTubeUploadService.cleanupLocalFile(videoFile.path);

                        logger.info('Video uploaded to YouTube for post', {
                            postId: 'pending',
                            youtubeVideoId,
                            userId: user.id,
                        });

                    } catch (youtubeError) {
                        logger.error('Failed to upload video to YouTube:', {
                            error: youtubeError instanceof Error ? youtubeError.message : youtubeError,
                            userId: user.id,
                        });

                        return res.status(500).json({
                            message: 'Failed to upload video to YouTube',
                            error: process.env.NODE_ENV === 'development'
                                ? (youtubeError instanceof Error ? youtubeError.message : 'Unknown error')
                                : 'Internal server error',
                        });
                    }
                }
            }

            const postData = {
                authorId: profile.id,
                caption: req.body.caption,
                type: postType,
                imageUrls: imageUrls.length > 0 ? imageUrls : undefined,
                videoUrl,
                youtubeVideoId,
            };

            const post = await postRepository.create(postData);

            // Create activity for followers
            await activityService.createNewPostActivity(post.id, profile.id);

            // Trigger achievement for post creation using the new system
            try {
                await AchievementTriggers.triggerPostCreated(user.id, post.id, {
                    content: req.body.caption,
                    hasImages: imageUrls.length > 0,
                    hasVideo: !!videoUrl
                });
                
                logger.info('Post creation achievement trigger completed', {
                    userId: user.id,
                    postId: post.id,
                    profileId: profile.id
                });
            } catch (achievementError) {
                // Log achievement error but don't fail the post creation
                logger.error('Error triggering post creation achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    userId: user.id,
                    postId: post.id
                });
            }

            logger.info('Post created', {
                userId: user.id,
                postId: post.id,
                type: postType,
                hasImages: imageUrls.length > 0,
                hasVideo: !!videoUrl,
                youtubeVideoId,
            });

            return res.status(201).json({
                message: 'Post created successfully',
                post
            });

        } catch (error) {
            logger.error('Error creating post:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get all posts (feed)
     * GET /api/posts
     */
    public async getAllPosts(req: Request, res: Response): Promise<Response> {
        try {
            const limit = parseInt(req.query.limit as string) || 20;
            const offset = parseInt(req.query.offset as string) || 0;

            const posts = await postRepository.findAll(limit, offset);

            // Get current user's profile if authenticated
            let currentUserProfileId: string | null = null;
            try {
                const { keycloakId } = getUserFromToken(req);
                if (keycloakId) {
                    const user = await userRepository.findByKeycloakId(keycloakId);
                    if (user) {
                        const profile = await studentProfileRepository.findByUserId(user.id);
                        if (profile) {
                            currentUserProfileId = profile.id;
                        }
                    }
                }
            } catch (error) {
                // User not authenticated, continue without user context
            }

            // Enhance posts with additional metadata
            const enhancedPosts = posts.map(post => {
                const isLikedByCurrentUser = currentUserProfileId 
                    ? post.likes?.some(like => like.userId === currentUserProfileId) 
                    : false;

                return {
                    ...post,
                    isLikedByCurrentUser,
                    likesPreview: post.likes?.slice(0, 3).map(like => ({
                        id: like.id,
                        userId: like.userId,
                        fullname: like.user?.user?.fullname || 'Unknown',
                        profilePicture: like.user?.profilePicture,
                        createdAt: like.createdAt
                    })) || [],
                    commentsPreview: post.comments?.slice(0, 2).map(comment => ({
                        id: comment.id,
                        userId: comment.userId,
                        fullname: comment.user?.user?.fullname || 'Unknown',
                        profilePicture: comment.user?.profilePicture,
                        content: comment.content,
                        repliesCount: comment.repliesCount,
                        createdAt: comment.createdAt
                    })) || []
                };
            });

            return res.status(200).json({
                count: enhancedPosts.length,
                posts: enhancedPosts
            });

        } catch (error) {
            logger.error('Error fetching posts:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get post by ID
     * GET /api/posts/:postId
     */
    public async getPostById(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);

            const post = await postRepository.findById(postId);
            if (!post) {
                return res.status(404).json({ message: 'Post not found' });
            }

            // Get current user's profile if authenticated
            let currentUserProfileId: string | null = null;
            try {
                const { keycloakId } = getUserFromToken(req);
                if (keycloakId) {
                    const user = await userRepository.findByKeycloakId(keycloakId);
                    if (user) {
                        const profile = await studentProfileRepository.findByUserId(user.id);
                        if (profile) {
                            currentUserProfileId = profile.id;
                        }
                    }
                }
            } catch (error) {
                // User not authenticated, continue without user context
            }

            const isLikedByCurrentUser = currentUserProfileId 
                ? post.likes?.some(like => like.userId === currentUserProfileId) 
                : false;

            const enhancedPost = {
                ...post,
                isLikedByCurrentUser,
                likes: post.likes?.map(like => ({
                    id: like.id,
                    userId: like.userId,
                    fullname: like.user?.user?.fullname || 'Unknown',
                    profilePicture: like.user?.profilePicture,
                    createdAt: like.createdAt
                })) || [],
                comments: post.comments?.map((comment: any) => ({
                    id: comment.id,
                    userId: comment.userId,
                    fullname: comment.user?.user?.fullname || 'Unknown',
                    profilePicture: comment.user?.profilePicture,
                    content: comment.content,
                    repliesCount: comment.repliesCount,
                    createdAt: comment.createdAt,
                    updatedAt: comment.updatedAt,
                    replies: comment.replies?.map((reply: any) => ({
                        id: reply.id,
                        userId: reply.userId,
                        fullname: reply.user?.user?.fullname || 'Unknown',
                        profilePicture: reply.user?.profilePicture,
                        content: reply.content,
                        createdAt: reply.createdAt,
                        updatedAt: reply.updatedAt
                    })) || []
                })) || []
            };

            return res.status(200).json({ post: enhancedPost });

        } catch (error) {
            logger.error('Error fetching post:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get posts by author
     * GET /api/posts/author/:profileId
     */
    public async getPostsByAuthor(req: Request, res: Response): Promise<Response> {
        try {
            const profileId = param(req.params.profileId);
            const limit = parseInt(req.query.limit as string) || 20;
            const offset = parseInt(req.query.offset as string) || 0;

            const posts = await postRepository.findByAuthorId(profileId, limit, offset);

            // Get current user's profile if authenticated
            let currentUserProfileId: string | null = null;
            try {
                const { keycloakId } = getUserFromToken(req);
                if (keycloakId) {
                    const user = await userRepository.findByKeycloakId(keycloakId);
                    if (user) {
                        const profile = await studentProfileRepository.findByUserId(user.id);
                        if (profile) {
                            currentUserProfileId = profile.id;
                        }
                    }
                }
            } catch (error) {
                // User not authenticated, continue without user context
            }

            // Enhance posts with additional metadata
            const enhancedPosts = posts.map(post => {
                const isLikedByCurrentUser = currentUserProfileId 
                    ? post.likes?.some(like => like.userId === currentUserProfileId) 
                    : false;

                return {
                    ...post,
                    isLikedByCurrentUser,
                    likesPreview: post.likes?.slice(0, 3).map(like => ({
                        id: like.id,
                        userId: like.userId,
                        fullname: like.user?.user?.fullname || 'Unknown',
                        profilePicture: like.user?.profilePicture,
                        createdAt: like.createdAt
                    })) || [],
                    commentsPreview: post.comments?.slice(0, 2).map(comment => ({
                        id: comment.id,
                        userId: comment.userId,
                        fullname: comment.user?.user?.fullname || 'Unknown',
                        profilePicture: comment.user?.profilePicture,
                        content: comment.content,
                        repliesCount: comment.repliesCount,
                        createdAt: comment.createdAt
                    })) || []
                };
            });

            return res.status(200).json({
                count: enhancedPosts.length,
                posts: enhancedPosts
            });

        } catch (error) {
            logger.error('Error fetching posts by author:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update a post
     * PUT /api/posts/:postId
     */
    public async updatePost(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);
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

            const post = await postRepository.findById(postId);
            if (!post) {
                return res.status(404).json({ message: 'Post not found' });
            }

            // Check if user is the author
            if (post.authorId !== profile.id) {
                return res.status(403).json({ message: 'You can only update your own posts' });
            }

            // Prevent changing authorId
            delete req.body.authorId;
            delete req.body.likesCount;
            delete req.body.commentsCount;

            const updatedPost = await postRepository.update(postId, req.body);

            logger.info('Post updated', {
                userId: user.id,
                postId
            });

            return res.status(200).json({
                message: 'Post updated successfully',
                post: updatedPost
            });

        } catch (error) {
            logger.error('Error updating post:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Delete a post
     * DELETE /api/posts/:postId
     */
    public async deletePost(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);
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

            const post = await postRepository.findById(postId);
            if (!post) {
                return res.status(404).json({ message: 'Post not found' });
            }

            // Check if user is the author
            if (post.authorId !== profile.id) {
                return res.status(403).json({ message: 'You can only delete your own posts' });
            }

            await postRepository.delete(postId);

            logger.info('Post deleted', {
                userId: user.id,
                postId
            });

            return res.status(200).json({ message: 'Post deleted successfully' });

        } catch (error) {
            logger.error('Error deleting post:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Like a post
     * POST /api/posts/:postId/like
     */
    public async likePost(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                return res.status(403).json({ message: 'Only students can like posts' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                return res.status(404).json({ message: 'Profile not found' });
            }

            const post = await postRepository.findById(postId);
            if (!post) {
                return res.status(404).json({ message: 'Post not found' });
            }

            // Check if already liked
            const existingLike = await likeRepository.findByPostAndUser(postId, profile.id);
            if (existingLike) {
                return res.status(409).json({ message: 'You already liked this post' });
            }

            // Import LikeableType
            const { LikeableType } = await import('../entities/Like');

            // Create like with proper polymorphic fields
            const like = await likeRepository.create({
                likeableType: LikeableType.POST,
                likeableId: postId,
                postId: postId,
                userId: profile.id
            });

            await postRepository.incrementLikesCount(postId);

            // Create activity for post author (if not liking own post)
            if (post.authorId !== profile.id) {
                await activityService.createLikeActivity(postId, post.authorId, profile.id);
            }

            // Trigger achievement for post like received using the new system
            try {
                // Get post author's user ID for achievement
                const postAuthorProfile = await studentProfileRepository.findById(post.authorId);
                if (postAuthorProfile) {
                    const postAuthorUser = await userRepository.findById(postAuthorProfile.userId);
                    if (postAuthorUser) {
                        await AchievementTriggers.triggerPostLikeReceived(postAuthorUser.id, postId, user.id);
                    }
                }
                
                logger.info('Post like achievement trigger completed', {
                    likerId: user.id,
                    postId,
                    postAuthorId: post.authorId
                });
            } catch (achievementError) {
                // Log achievement error but don't fail the like action
                logger.error('Error triggering post like achievement:', {
                    error: achievementError instanceof Error ? achievementError.message : achievementError,
                    userId: user.id,
                    postId
                });
            }

            logger.info('Post liked', {
                userId: user.id,
                postId,
                likeId: like.id
            });

            return res.status(201).json({
                message: 'Post liked successfully',
                like
            });

        } catch (error) {
            logger.error('Error liking post:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Unlike a post
     * DELETE /api/posts/:postId/like
     */
    public async unlikePost(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);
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

            const existingLike = await likeRepository.findByPostAndUser(postId, profile.id);
            if (!existingLike) {
                return res.status(400).json({ message: 'Post not liked yet' });
            }

            await likeRepository.deleteByPostAndUser(postId, profile.id);
            await postRepository.decrementLikesCount(postId);

            logger.info('Post unliked', {
                userId: user.id,
                postId
            });

            return res.status(200).json({ message: 'Post unliked successfully' });

        } catch (error) {
            logger.error('Error unliking post:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get likes for a post
     * GET /api/posts/:postId/likes
     */
    public async getPostLikes(req: Request, res: Response): Promise<Response> {
        try {
            const postId = param(req.params.postId);

            const likes = await likeRepository.findByPostId(postId);

            // Enhance likes with complete user data
            const enhancedLikes = likes.map(like => ({
                id: like.id,
                postId: like.postId,
                userId: like.userId,
                createdAt: like.createdAt,
                user: {
                    id: like.user?.id,
                    userId: like.user?.userId,
                    fullname: like.user?.user?.fullname || 'Unknown',
                    email: like.user?.user?.email,
                    profilePicture: like.user?.profilePicture,
                    bio: like.user?.bio,
                    city: like.user?.city,
                    state: like.user?.state,
                    country: like.user?.country
                }
            }));

            return res.status(200).json({
                count: enhancedLikes.length,
                likes: enhancedLikes
            });

        } catch (error) {
            logger.error('Error fetching post likes:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}
