import { Router } from 'express';
import { CommentController } from '../controllers/CommentController';
import { authenticate } from '../middlewares/rbac';
import * as Keycloak from 'keycloak-connect';

export function createCommentRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new CommentController();

    // Create comment on a post
    router.post('/posts/:postId/comments', authenticate(keycloak), controller.createComment.bind(controller));

    // Get comments for a post
    router.get('/posts/:postId/comments', authenticate(keycloak), controller.getCommentsByPost.bind(controller));

    // Update comment
    router.put('/comments/:commentId', authenticate(keycloak), controller.updateComment.bind(controller));

    // Delete comment
    router.delete('/comments/:commentId', authenticate(keycloak), controller.deleteComment.bind(controller));

    // Create reply to a comment
    router.post('/comments/:commentId/replies', authenticate(keycloak), controller.createReply.bind(controller));

    // Get replies for a comment
    router.get('/comments/:commentId/replies', authenticate(keycloak), controller.getRepliesByComment.bind(controller));

    // Update reply
    router.put('/replies/:replyId', authenticate(keycloak), controller.updateReply.bind(controller));

    // Delete reply
    router.delete('/replies/:replyId', authenticate(keycloak), controller.deleteReply.bind(controller));

    // Like comment
    router.post('/comments/:commentId/like', authenticate(keycloak), controller.likeComment.bind(controller));

    // Unlike comment
    router.delete('/comments/:commentId/like', authenticate(keycloak), controller.unlikeComment.bind(controller));

    // Like reply
    router.post('/replies/:replyId/like', authenticate(keycloak), controller.likeReply.bind(controller));

    // Unlike reply
    router.delete('/replies/:replyId/like', authenticate(keycloak), controller.unlikeReply.bind(controller));

    return router;
}
