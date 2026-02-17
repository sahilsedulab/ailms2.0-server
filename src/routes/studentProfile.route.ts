import { Router } from 'express';
import { StudentProfileController } from '../controllers/StudentProfileController';
import { authenticate } from '../middlewares/rbac';
import * as Keycloak from 'keycloak-connect';

export function createStudentProfileRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new StudentProfileController();

    // Create profile
    router.post('/', authenticate(keycloak), controller.createProfile.bind(controller));

    // Get my profile
    router.get('/me', authenticate(keycloak), controller.getMyProfile.bind(controller));

    // Update my profile
    router.put('/me', authenticate(keycloak), controller.updateMyProfile.bind(controller));

    // Delete my profile
    router.delete('/me', authenticate(keycloak), controller.deleteMyProfile.bind(controller));

    // Get all public profiles
    router.get('/', authenticate(keycloak), controller.getAllPublicProfiles.bind(controller));

    // Get profile by ID
    router.get('/:profileId', authenticate(keycloak), controller.getProfileById.bind(controller));

    return router;
}
