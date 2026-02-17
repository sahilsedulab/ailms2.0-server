import { Router } from 'express';
import { VideoController } from '../controllers/VideoController';
import Keycloak from 'keycloak-connect';
import { authenticate } from "../middlewares/rbac";
import { handleVideoUploadError, uploadSingleVideo } from '../config/multer.config';

export const createVideoRoutes = (keycloak: Keycloak.Keycloak): Router => {
    const router = Router();
    const controller = new VideoController();

    /**
     * @route POST /api/videos/upload
     * @desc Upload video to YouTube private channel
     * @access Private (Authenticated users)
     */
    router.post('/upload', authenticate(keycloak), uploadSingleVideo, handleVideoUploadError, controller.uploadVideo.bind(controller));

    /**
     * @route GET /api/videos/:videoId
     * @desc Get video details from YouTube
     * @access Private (Authenticated users)
     */
    router.get( '/get-video-details/:id', authenticate(keycloak), controller.getVideoDetails.bind(controller));

    /**
     * @route PUT /api/videos/:videoId/privacy
     * @desc Update video privacy status
     * @access Private (HOD, Admin roles only)
     */
    router.put('/privacy/:id', authenticate(keycloak), controller.updateVideoPrivacy.bind(controller));
    
    /**
     * @route Get /api/videos
     * @desc Get All video 
     * @access Private (HOD, Admin roles only)
     */
    router.get('/youtube', authenticate(keycloak), controller.getAllVideosFromYouTube.bind(controller));

    /**
     * @route Get /api/videos
     * @desc Get All video 
     * @access Private (HOD, Admin roles only)
     */
    router.delete('/delete/:id', authenticate(keycloak), controller.deleteYouTubeVideo.bind(controller));
    
    router.put('/update-metadata/:id', authenticate(keycloak), controller.updateVideoMetadata.bind(controller));

    router.get('/download/:id', authenticate(keycloak), controller.downloadYouTubeVideo.bind(controller));

    return router;
};