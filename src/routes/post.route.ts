import { Router } from 'express';
import { PostController } from '../controllers/PostController';
import { authenticate } from '../middlewares/rbac';
import { uploadErrorHandler } from '../middlewares/uploadErrorHandler';
import { uploadPostMedia } from '../config/multer.config';
import * as Keycloak from 'keycloak-connect';

export function createPostRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new PostController();

    // Create post (with optional file uploads)
    router.post(
        '/', 
        authenticate(keycloak), 
        uploadPostMedia,
        uploadErrorHandler,
        controller.createPost.bind(controller)
    );

    // Get all posts (feed)
    router.get('/', authenticate(keycloak), controller.getAllPosts.bind(controller));

    // Get post by ID
    router.get('/:postId', authenticate(keycloak), controller.getPostById.bind(controller));

    // Get posts by author
    router.get('/author/:profileId', authenticate(keycloak), controller.getPostsByAuthor.bind(controller));

    // Update post
    router.put('/:postId', authenticate(keycloak), controller.updatePost.bind(controller));

    // Delete post
    router.delete('/:postId', authenticate(keycloak), controller.deletePost.bind(controller));

    // Like post
    router.post('/:postId/like', authenticate(keycloak), controller.likePost.bind(controller));

    // Unlike post
    router.delete('/:postId/like', authenticate(keycloak), controller.unlikePost.bind(controller));

    // Get post likes
    router.get('/:postId/likes', authenticate(keycloak), controller.getPostLikes.bind(controller));

    return router;
}
