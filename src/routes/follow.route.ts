import { Router } from 'express';
import { FollowController } from '../controllers/FollowController';
import { authenticate } from '../middlewares/rbac';
import * as Keycloak from 'keycloak-connect';

export function createFollowRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new FollowController();

    // Route to follow a profile (POST to indicate creation of a relationship)
    // The profileId in the URL is the profile to be followed (the 'following')
    router.post('/:followingProfileId', authenticate(keycloak), controller.followProfile.bind(controller));

    // Route to unfollow a profile (DELETE a relationship)
    // The profileId in the URL is the profile to be unfollowed (the 'following')
    router.delete('/:followingProfileId', authenticate(keycloak), controller.unfollowProfile.bind(controller));

    // Route to get all profiles following a user
    router.get('/:profileId/followers', controller.getFollowers.bind(controller));

    // Route to get all profiles a user is following
    router.get('/:profileId/following', controller.getFollowing.bind(controller));

    // Route to check follow status between authenticated user and a profile
    router.get('/:profileId/status', authenticate(keycloak), controller.checkFollowStatus.bind(controller));

    // Route to get mutual followers
    router.get('/:profileId/mutual', controller.getMutualFollowers.bind(controller));

    // Route to get follow statistics
    router.get('/:profileId/stats', controller.getFollowStats.bind(controller));

    return router;
}