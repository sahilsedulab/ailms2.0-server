import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { AudioController } from '../controllers/AudioController';
import { authenticate } from '../middlewares/rbac';
import { handleAudioCoverUploadError, handleAudioUploadError, uploadAudioCoverPicture, uploadSingleAudio } from '../config/multer.config';

export const createAudioRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new AudioController();

    /**
     * @route POST /api/audios/upload
     * @desc Upload audio file with metadata
     */
    router.post('/upload', authenticate(keycloak), uploadSingleAudio, handleAudioUploadError, controller.uploadAudio.bind(controller));

    /**
     * @route POST /api/audios/upload-cover
     * @desc Upload cover image for audio
     */
    router.post('/upload-cover', authenticate(keycloak), uploadAudioCoverPicture, handleAudioCoverUploadError, controller.uploadAudioCover.bind(controller));

    /**
     * @route GET /api/audios
     * @desc Get all audio files
     */
    router.get('/', authenticate(keycloak), controller.getAllAudios.bind(controller));

    /**
     * @route GET /api/audios/:id
     * @desc Get single audio file by ID
     */
    router.get('/:id', authenticate(keycloak), controller.getAudioById.bind(controller));

    /**
     * @route DELETE /api/audios/:id
     * @desc Delete audio file by ID
     */
    router.delete('/:id', authenticate(keycloak), controller.deleteAudio.bind(controller));

    return router;
};
