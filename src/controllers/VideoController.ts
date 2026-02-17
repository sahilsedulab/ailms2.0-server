import { Request, Response } from 'express';
import { getUserFromToken } from '../middlewares/rbac';
import { UserRepository } from '../repositories/UserRepository';
import logger from '../utils/logger';
import { getYouTubeClient } from '../config/youtube.config';
import { VideoRepository } from '../repositories/VideoRepository';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { param } from '../utils/param';
import { getRelativeFilePath, getUploadSubDir, ensureDirectoryExists } from '../utils/uploadPaths';

const userRepository = new UserRepository();
const videoRepository = new VideoRepository();

export class VideoController {

    private cleanupFile(filePath: string) {
        try {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                logger.info('Temporary file cleaned up', { filePath });
            }
        } catch (error) {
            logger.error('Error cleaning up file:', { filePath, error });
        }
    }

    public async uploadVideo(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (!req.file) {
                return res.status(400).json({ message: 'No video file uploaded' });
            }

            const { title, description, tags, division, semester, departmentId, universityId, year, courseId } = req.body;

            if (!departmentId || !universityId) {
                return res.status(400).json({ message: 'Department & University are required' });
            }

            if (!title) {
                return res.status(400).json({ message: 'Video title is required' });
            }

            if (!description) {
                return res.status(400).json({ message: 'Video description is required' });
            }

            // For subject-based uploads (courseId is subjectId), division, semester, year are optional
            const isSubjectBased = !!courseId;

            if (!isSubjectBased) {
                // For course-based uploads, these fields are required
                if (!division) {
                    return res.status(400).json({ message: 'Division is required' });
                }

                if (!semester) {
                    return res.status(400).json({ message: 'Semester is required' });
                }

                if (!year) {
                    return res.status(400).json({ message: 'Year is required' });
                }
            }

            // Parse divisions - it should be a JSON string from frontend
            let divisions: string[] = [];
            if (division) {
                try {
                    divisions = typeof division === 'string' ? JSON.parse(division) : division;
                    if (!Array.isArray(divisions)) {
                        divisions = [];
                    }
                } catch (error) {
                    divisions = [];
                }
            }

            const youtube = getYouTubeClient();

            const metadata = {
                snippet: {
                    title: title,
                    description: description || '',
                    tags: [], // Remove tags requirement
                },
                status: {
                    privacyStatus: 'unlisted',
                },
            };

            // ✅ ACTUAL upload to YouTube
            const uploadResult = await youtube.videos.insert({
                part: ['snippet', 'status'],
                requestBody: metadata,
                media: {
                    body: fs.createReadStream(req.file.path),
                },
            });

            // ✅ Cleanup local file
            this.cleanupFile(req.file.path);

            // ✅ SAVE IN DATABASE AFTER SUCCESSFUL YOUTUBE UPLOAD
            const videoRecord = await videoRepository.create({
                youtubeVideoId: uploadResult.data.id!,
                division: divisions,
                semester: semester || undefined,
                year: year ? parseInt(year) : undefined,
                departmentId,
                universityId,
                courseId: courseId || undefined, // Save courseId (subjectId) if provided
            });

            logger.info('Video uploaded to YouTube successfully', {
                id: uploadResult.data.id,
                title: uploadResult.data.snippet?.title,
                uploadedBy: user.email,
            });

            return res.status(201).json({
                message: 'Video uploaded successfully',
                data: {
                    id: uploadResult.data.id,
                    title: uploadResult.data.snippet?.title,
                    description: uploadResult.data.snippet?.description,
                    thumbnailUrl: uploadResult.data.snippet?.thumbnails?.default?.url,
                    youtubeUrl: `https://www.youtube.com/watch?v=${uploadResult.data.id}`,
                    privacyStatus: uploadResult.data.status?.privacyStatus,
                },
            });

        } catch (error) {
            logger.error('Error uploading video to YouTube:', error);

            if (req.file) {
                this.cleanupFile(req.file.path);
            }

            return res.status(500).json({
                message: 'Failed to upload video to YouTube',
                error: process.env.NODE_ENV === 'development'
                    ? (error as Error).message
                    : 'Internal server error',
            });
        }
    }

    public async getVideoDetails(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            if (!id) {
                return res.status(400).json({ message: 'Video ID is required' });
            }

            // ✅ Authenticated YouTube client
            const youtube = getYouTubeClient();

            // ✅ Fetch real video details
            const response = await youtube.videos.list({
                part: ['snippet', 'status', 'statistics', 'contentDetails'],
                id: [id],
            });

            const video = response.data.items?.[0];

            if (!video) {
                return res.status(404).json({
                    message: 'Video not found on YouTube',
                });
            }

            return res.status(200).json({
                message: 'Video details retrieved successfully',
                data: {
                    id: video.id,
                    title: video.snippet?.title,
                    description: video.snippet?.description,
                    thumbnailUrl: video.snippet?.thumbnails?.high?.url
                        || video.snippet?.thumbnails?.default?.url,
                    youtubeUrl: `https://www.youtube.com/watch?v=${video.id}`,
                    privacyStatus: video.status?.privacyStatus,
                    uploadStatus: video.status?.uploadStatus,
                    duration: video.contentDetails?.duration,
                    viewCount: video.statistics?.viewCount,
                    likeCount: video.statistics?.likeCount,
                    commentCount: video.statistics?.commentCount,
                    publishedAt: video.snippet?.publishedAt,
                },
            });

        } catch (error: any) {
            logger.error('Error fetching video details from YouTube', {
                error: error?.message,
            });

            // 🎯 Better error mapping
            if (error?.code === 401) {
                return res.status(401).json({
                    message: 'YouTube authorization failed',
                });
            }

            if (error?.code === 403) {
                return res.status(403).json({
                    message: 'Access denied or quota exceeded',
                });
            }

            return res.status(500).json({
                message: 'Failed to fetch video details',
                error: process.env.NODE_ENV === 'development'
                    ? error.message
                    : 'Internal server error',
            });
        }
    }

    public async updateVideoPrivacy(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);
            const { privacyStatus } = req.body;

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Only allow certain roles to change privacy
            if (!['hod', 'college_admin', 'university_admin', 'super_admin'].includes(user.role)) {
                return res.status(403).json({ message: 'Permission denied' });
            }

            if (!id || !privacyStatus) {
                return res.status(400).json({ message: 'Video ID and privacy status are required' });
            }

            // Validate privacy status
            const validPrivacyStatuses = ['private', 'unlisted', 'public'];
            if (!validPrivacyStatuses.includes(privacyStatus)) {
                return res.status(400).json({
                    message: 'Invalid privacy status. Must be: private, unlisted, or public'
                });
            }

            const youtube = await getYouTubeClient();
            const response = await youtube.videos.update({
                part: ['status'],
                requestBody: {
                    id: id,
                    status: {
                        privacyStatus: privacyStatus
                    }
                }
            });
            const updatedVideo = response.data;

            return res.status(200).json({
                message: 'Video privacy updated successfully',
                data: {
                    id: updatedVideo.id,
                    privacyStatus: updatedVideo.status?.privacyStatus,
                    uploadStatus: updatedVideo.status?.uploadStatus,
                    embeddable: updatedVideo.status?.embeddable,
                    license: updatedVideo.status?.license,
                    publicStatsViewable: updatedVideo.status?.publicStatsViewable,
                },
            });

        } catch (error) {
            logger.error('Error updating video privacy:', error);
            return res.status(500).json({ message: 'Failed to update video privacy' });
        }
    }

    public async getAllVideosFromYouTube(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const { universityId, semester, division, year, courseId } = req.query;

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            if (!universityId) {
                return res.status(400).json({ message: 'universityId is required' });
            }

            const videosData = await videoRepository.findById(
                universityId as string, 
                semester as string, 
                division as string,
                year ? parseInt(year as string) : undefined,
                courseId as string
            );

            if (!videosData.length) {
                return res.status(200).json({ message: 'No videos found for given filters', data: [] });
            }

            // 2️⃣ Extract YouTube IDs
            const youtubeIds = videosData.map(v => v.youtubeVideoId).filter(Boolean) as string[];

            // YouTube API allows max 50 IDs per call
            const youtube = getYouTubeClient();

            const ytResponse = await youtube.videos.list({
                part: ['snippet', 'contentDetails', 'status'],
                id: youtubeIds.slice(0, 50),
            });

            const dbVideoMap = new Map(
                videosData.map(v => [v.youtubeVideoId, v])
            );

            const videos =
                ytResponse.data.items?.map((item) => {
                    const dbVideo = dbVideoMap.get(item.id as string);

                    return {
                        youtubeVideoId: item.id,
                        title: item.snippet?.title,
                        description: item.snippet?.description,
                        thumbnailUrl:
                            item.snippet?.thumbnails?.high?.url ||
                            item.snippet?.thumbnails?.default?.url,
                        publishedAt: item.snippet?.publishedAt,
                        duration: item.contentDetails?.duration,
                        privacyStatus: item.status?.privacyStatus,
                        youtubeUrl: `https://www.youtube.com/watch?v=${item.id}`,

                        // ✅ ADD DB VALUES (updated structure)
                        semester: dbVideo?.semester ?? null,
                        division: dbVideo?.division ?? null,
                        year: dbVideo?.year ?? null,
                        departmentId: dbVideo?.departmentId ?? null,
                        universityId: dbVideo?.universityId ?? null,
                        courseId: dbVideo?.courseId ?? null,
                        
                    };
                }) || [];

            return res.status(200).json({
                message: 'Videos fetched successfully',
                total: videos.length,
                data: videos,
            });

        } catch (error: any) {
            logger.error('Error fetching videos', { error: error.message });

            return res.status(500).json({
                message: 'Failed to fetch videos',
                error: process.env.NODE_ENV === 'development'
                    ? error.message
                    : 'Internal server error',
            });
        }
    }

    public async deleteYouTubeVideo(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (!['hod', 'college_admin', 'university_admin', 'super_admin'].includes(user.role)) {
                return res.status(403).json({ message: 'Permission denied' });
            }

            if (!id) {
                return res.status(400).json({ message: 'Video ID is required' });
            }

            const youtube = getYouTubeClient();

            await youtube.videos.delete({ id: id });

            logger.info('YouTube video deleted successfully', {
                id: id,
                deletedBy: user.email,
            });

            return res.status(200).json({ message: 'Video deleted from YouTube successfully', data: { id: id }, });

        } catch (error: any) {
            logger.error('Error deleting YouTube video', {
                error: error?.message,
            });

            if (error?.code === 401) {
                return res.status(401).json({
                    message: 'YouTube authorization failed',
                });
            }

            if (error?.code === 403) {
                return res.status(403).json({
                    message: 'Access denied or insufficient permissions',
                });
            }

            if (error?.code === 404) {
                return res.status(404).json({
                    message: 'Video not found or already deleted',
                });
            }

            return res.status(500).json({
                message: 'Failed to delete YouTube video',
                error: process.env.NODE_ENV === 'development'
                    ? error.message
                    : 'Internal server error',
            });
        }
    }

    public async downloadYouTubeVideo(req: Request, res: Response) {
    try {
        const { keycloakId } = getUserFromToken(req);
        const { id } = req.params;

        if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

        const user = await userRepository.findByKeycloakId(keycloakId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const videoUrl = `https://www.youtube.com/watch?v=${id}`;

        const downloadDir = getUploadSubDir('youtube-videos');
        ensureDirectoryExists(downloadDir);

        // ✅ FIXED filename (VERY IMPORTANT)
        const fileName = `${id}.mp4`;
        const filePath = path.join(downloadDir, fileName);
        const ytDlpPath = path.join(
            process.cwd(),
            'node_modules',
            'youtube-dl-exec',
            'bin',
            'yt-dlp.exe'
        );

        const yt = spawn(
            ytDlpPath,
            [
                videoUrl,
                '-f', 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]',
                '--ffmpeg-location', ffmpegInstaller.path,
                '--merge-output-format', 'mp4',
                '-o', filePath,
            ],
            {
                windowsHide: true,
                stdio: ['ignore', 'pipe', 'pipe'], // ❌ inherit nahi
            }
        );

        // OPTIONAL: log progress (backend only)
        yt.stdout.on('data', (data) => {
            const output = data.toString();
            const match = output.match(/(\d+\.\d+)%/);
            if (match) {
                logger.info(`Downloading ${id}: ${match[1]}%`);
            }
        });

        yt.on('close', (code) => {
            if (code === 0) {
                logger.info('Download completed', { videoId: id });

                // ✅ RESPONSE AFTER DOWNLOAD
                return res.status(200).json({
                    message: 'Download completed',
                    videoId: id,
                    filePath: getRelativeFilePath('youtube-videos', fileName),
                });
            } else {
                return res.status(500).json({ message: 'Download failed' });
            }
        });

        yt.on('error', (err) => {
            logger.error('yt-dlp error', err);
            return res.status(500).json({ message: 'Download error' });
        });

    } catch (err) {
        logger.error('Download error', err);
        return res.status(500).json({ message: 'Download failed' });
    }
}

    public async updateVideoMetadata(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);
            const { title, description } = req.body;

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (!['hod', 'college_admin', 'university_admin', 'super_admin'].includes(user.role)) {
                return res.status(403).json({ message: 'Permission denied' });
            }

            if (!id) {
                return res.status(400).json({ message: 'Video ID is required' });
            }

            if (!title && !description) {
                return res.status(400).json({
                    message: 'Title | description is required',
                });
            }

            const youtube = getYouTubeClient();

            const existingVideo = await youtube.videos.list({
                part: ['snippet'],
                id: [id],
            });

            const snippet = existingVideo.data.items?.[0]?.snippet;

            if (!snippet) {
                return res.status(404).json({ message: 'Video not found on YouTube' });
            }

            const updatedSnippet = {
                ...snippet,
                title: title ?? snippet.title,
                description: description ?? snippet.description,
            };

            const response = await youtube.videos.update({
                part: ['snippet'],
                requestBody: {
                    id,
                    snippet: updatedSnippet,
                },
            });

            logger.info('Video metadata updated successfully', {
                videoId: id,
                updatedBy: user.email,
            });

            return res.status(200).json({
                message: 'Video title/description updated successfully',
                data: {
                    id: response.data.id,
                    title: response.data.snippet?.title,
                    description: response.data.snippet?.description,
                    publishedAt: response.data.snippet?.publishedAt,
                },
            });

        } catch (error: any) {
            logger.error('Error updating video metadata', {
                error: error?.message,
            });

            if (error?.code === 401) {
                return res.status(401).json({ message: 'YouTube authorization failed' });
            }

            if (error?.code === 403) {
                return res.status(403).json({ message: 'Access denied or quota exceeded' });
            }

            return res.status(500).json({
                message: 'Failed to update video metadata',
                error: process.env.NODE_ENV === 'development'
                    ? error.message
                    : 'Internal server error',
            });
        }
    }

}