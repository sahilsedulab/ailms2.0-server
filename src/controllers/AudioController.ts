import { Request, Response } from 'express';
import { getUserFromToken } from '../middlewares/rbac';
import { AudioRepository } from '../repositories/AudioRepository';
import { getRelativeFilePath, deleteFileByRelativePath } from '../utils/uploadPaths';
import logger from '../utils/logger';
import path from 'path';

const audioRepository = new AudioRepository();

export class AudioController {
    public async uploadAudio(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const { title, frequency, description } = req.body;
            const file = req.file;

            // Validate required fields
            if (!title || !frequency || !description) {
                return res.status(400).json({ 
                    message: 'Missing required fields: title, frequency, description' 
                });
            }

            if (!file) {
                return res.status(400).json({ 
                    message: 'Audio file is required' 
                });
            }

            // Ensure single values (not arrays)
            const titleStr = Array.isArray(title) ? title[0] : title;
            const frequencyStr = Array.isArray(frequency) ? frequency[0] : frequency;
            const descriptionStr = Array.isArray(description) ? description[0] : description;

            // Create relative path for database storage
            const audioPath = getRelativeFilePath('audio', file.filename);

            // Save audio details to database
            const audioData = {
                title: titleStr,
                description: descriptionStr,
                frequency: parseInt(frequencyStr),
                audioPath,
                imagePath: null // Will be updated when cover is uploaded
            };

            const savedAudio = await audioRepository.create(audioData);

            logger.info(`Audio uploaded successfully: ${savedAudio.id}`);

            return res.status(201).json({
                message: 'Audio uploaded successfully',
                data: {
                    id: savedAudio.id,
                    title: savedAudio.title,
                    description: savedAudio.description,
                    frequency: savedAudio.frequency,
                    audioPath: savedAudio.audioPath,
                    imagePath: savedAudio.imagePath,
                    createdAt: savedAudio.createdAt
                }
            });

        } catch (error) {
            logger.error('Error uploading audio:', error);
            return res.status(500).json({ 
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async uploadAudioCover(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const { audioId } = req.body;
            const file = req.file;

            if (!audioId) {
                return res.status(400).json({ 
                    message: 'Audio ID is required' 
                });
            }

            if (!file) {
                return res.status(400).json({ 
                    message: 'Cover image file is required' 
                });
            }

            // Ensure single value (not array)
            const audioIdStr = Array.isArray(audioId) ? audioId[0] : audioId;

            // Check if audio exists
            const audio = await audioRepository.findById(parseInt(audioIdStr));
            if (!audio) {
                return res.status(404).json({ 
                    message: 'Audio not found' 
                });
            }

            // Create relative path for database storage
            const imagePath = getRelativeFilePath('audio-cover', file.filename);

            // Update audio with cover image path
            const updatedAudio = await audioRepository.update(audio.id, { imagePath });

            logger.info(`Audio cover uploaded successfully for audio: ${audio.id}`);

            return res.status(200).json({
                message: 'Audio cover uploaded successfully',
                data: updatedAudio
            });

        } catch (error) {
            logger.error('Error uploading audio cover:', error);
            return res.status(500).json({ 
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async getAllAudios(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const audios = await audioRepository.findAll();

            // Convert file paths to full URLs
            const baseUrl = `${req.protocol}://${req.get('host')}`;
            const audiosWithUrls = audios.map(audio => ({
                ...audio,
                audioUrl: audio.audioPath ? `${baseUrl}/${audio.audioPath}` : null,
                imageUrl: audio.imagePath ? `${baseUrl}/${audio.imagePath}` : null
            }));

            return res.status(200).json({
                message: 'Audios retrieved successfully',
                data: audiosWithUrls,
                count: audios.length
            });

        } catch (error) {
            logger.error('Error retrieving audios:', error);
            return res.status(500).json({ 
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async getAudioById(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const { id } = req.params;
            const idStr = Array.isArray(id) ? id[0] : id;

            if (!idStr || isNaN(parseInt(idStr))) {
                return res.status(400).json({ 
                    message: 'Valid audio ID is required' 
                });
            }

            const audio = await audioRepository.findById(parseInt(idStr));

            if (!audio) {
                return res.status(404).json({ 
                    message: 'Audio not found' 
                });
            }

            // Convert file paths to full URLs
            const baseUrl = `${req.protocol}://${req.get('host')}`;
            const audioWithUrls = {
                ...audio,
                audioUrl: audio.audioPath ? `${baseUrl}/${audio.audioPath}` : null,
                imageUrl: audio.imagePath ? `${baseUrl}/${audio.imagePath}` : null
            };

            return res.status(200).json({
                message: 'Audio retrieved successfully',
                data: audioWithUrls
            });

        } catch (error) {
            logger.error('Error retrieving audio:', error);
            return res.status(500).json({ 
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async deleteAudio(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const { id } = req.params;
            const idStr = Array.isArray(id) ? id[0] : id;

            if (!idStr || isNaN(parseInt(idStr))) {
                return res.status(400).json({ 
                    message: 'Valid audio ID is required' 
                });
            }

            const audio = await audioRepository.findById(parseInt(idStr));

            if (!audio) {
                return res.status(404).json({ 
                    message: 'Audio not found' 
                });
            }

            // Delete files from filesystem
            deleteFileByRelativePath(audio.audioPath);
            
            if (audio.imagePath) {
                deleteFileByRelativePath(audio.imagePath);
            }

            // Delete from database
            const deleted = await audioRepository.delete(parseInt(idStr));

            if (!deleted) {
                return res.status(500).json({ 
                    message: 'Failed to delete audio from database' 
                });
            }

            logger.info(`Audio deleted successfully: ${idStr}`);

            return res.status(200).json({
                message: 'Audio deleted successfully'
            });

        } catch (error) {
            logger.error('Error deleting audio:', error);
            return res.status(500).json({ 
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}

