import { Router } from 'express';
import { FileUploadController } from '../controllers/FileUploadController';
import { authenticate } from '../middlewares/rbac';
import { uploadErrorHandler } from '../middlewares/uploadErrorHandler';
import * as Keycloak from 'keycloak-connect';
import { 
    uploadProfilePicture, 
    uploadCoverPhoto
} from '../config/multer.config';

export function createUploadRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new FileUploadController();

    // Upload profile picture
    router.post(
        '/profile-picture',
        authenticate(keycloak),
        uploadProfilePicture,
        uploadErrorHandler,
        controller.uploadProfilePicture.bind(controller)
    );

    // Upload cover photo
    router.post(
        '/cover-photo',
        authenticate(keycloak),
        uploadCoverPhoto,
        uploadErrorHandler,
        controller.uploadCoverPhoto.bind(controller)
    );

    return router;
}
