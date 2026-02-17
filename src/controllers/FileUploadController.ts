import { Request, Response } from 'express';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { UserRepository } from '../repositories/UserRepository';
import { getUserFromToken } from '../middlewares/rbac';
import { getFileUrl, deleteFile } from '../config/multer.config';
import { getRelativeFilePath, deleteFileByRelativePath } from '../utils/uploadPaths';
import logger from '../utils/logger';
import path from 'path';

const studentProfileRepository = new StudentProfileRepository();
const userRepository = new UserRepository();

export class FileUploadController {

    /**
     * Upload profile picture
     * POST /api/upload/profile-picture
     */
    public async uploadProfilePicture(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            if (!req.file) {
                return res.status(400).json({ message: 'No file uploaded' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                // Delete uploaded file if user is not authorized
                deleteFile(req.file.path);
                return res.status(403).json({ message: 'Only students can upload profile pictures' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                deleteFile(req.file.path);
                return res.status(404).json({ message: 'Profile not found. Please create a profile first.' });
            }

            // Delete old profile picture if exists
            if (profile.profilePicture) {
                deleteFileByRelativePath(profile.profilePicture);
            }

            // Generate file URL
            const fileUrl = getRelativeFilePath('profile-pictures', req.file.filename);
            
            // Update profile with new picture URL
            await studentProfileRepository.update(profile.id, {
                profilePicture: fileUrl
            });

            logger.info('Profile picture uploaded', {
                userId: user.id,
                filename: req.file.filename
            });

            return res.status(200).json({
                message: 'Profile picture uploaded successfully',
                url: getFileUrl(req, fileUrl),
                path: fileUrl
            });

        } catch (error) {
            logger.error('Error uploading profile picture:', error);
            // Clean up uploaded file on error
            if (req.file) {
                deleteFile(req.file.path);
            }
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Upload cover photo
     * POST /api/upload/cover-photo
     */
    public async uploadCoverPhoto(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            
            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            if (!req.file) {
                return res.status(400).json({ message: 'No file uploaded' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'student') {
                deleteFile(req.file.path);
                return res.status(403).json({ message: 'Only students can upload cover photos' });
            }

            const profile = await studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                deleteFile(req.file.path);
                return res.status(404).json({ message: 'Profile not found. Please create a profile first.' });
            }

            // Delete old cover photo if exists
            if (profile.coverPhoto) {
                deleteFileByRelativePath(profile.coverPhoto);
            }

            // Generate file URL
            const fileUrl = getRelativeFilePath('cover-photos', req.file.filename);
            
            // Update profile with new cover photo URL
            await studentProfileRepository.update(profile.id, {
                coverPhoto: fileUrl
            });

            logger.info('Cover photo uploaded', {
                userId: user.id,
                filename: req.file.filename
            });

            return res.status(200).json({
                message: 'Cover photo uploaded successfully',
                url: getFileUrl(req, fileUrl),
                path: fileUrl
            });

        } catch (error) {
            logger.error('Error uploading cover photo:', error);
            if (req.file) {
                deleteFile(req.file.path);
            }
            return res.status(500).json({ message: 'Internal server error' });
        }
    }


}
