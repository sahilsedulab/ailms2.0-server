import { getYouTubeClient } from '../config/youtube.config';
import fs from 'fs';
import logger from '../utils/logger';

export interface YouTubeUploadOptions {
    title: string;
    description?: string;
    tags?: string[];
    privacyStatus?: 'private' | 'unlisted' | 'public';
}

export interface YouTubeUploadResult {
    videoId: string;
    title: string;
    description?: string;
    thumbnailUrl?: string;
    youtubeUrl: string;
    privacyStatus: string;
}

export class YouTubeUploadService {
    /**
     * Upload video to YouTube private channel
     * @param filePath - Local path to video file
     * @param options - Upload options (title, description, etc.)
     * @returns YouTube upload result with video ID and URL
     */
    public async uploadVideoToYouTube(
        filePath: string,
        options: YouTubeUploadOptions
    ): Promise<YouTubeUploadResult> {
        try {
            // Validate file exists
            if (!fs.existsSync(filePath)) {
                throw new Error(`Video file not found: ${filePath}`);
            }

            // Get file size for logging
            const fileStats = fs.statSync(filePath);
            const fileSizeMB = (fileStats.size / (1024 * 1024)).toFixed(2);

            logger.info('Starting YouTube video upload', {
                filePath,
                fileSizeMB,
                title: options.title,
            });

            const youtube = getYouTubeClient();

            // Prepare metadata
            const metadata = {
                snippet: {
                    title: options.title,
                    description: options.description || '',
                    tags: options.tags || [],
                },
                status: {
                    privacyStatus: options.privacyStatus || 'private',
                },
            };

            // Upload to YouTube
            const uploadResult = await youtube.videos.insert({
                part: ['snippet', 'status'],
                requestBody: metadata,
                media: {
                    body: fs.createReadStream(filePath),
                },
            });

            const videoData = uploadResult.data;

            if (!videoData.id) {
                throw new Error('YouTube upload failed: No video ID returned');
            }

            logger.info('Video uploaded to YouTube successfully', {
                videoId: videoData.id,
                title: videoData.snippet?.title,
                privacyStatus: videoData.status?.privacyStatus,
            });

            return {
                videoId: videoData.id,
                title: videoData.snippet?.title || options.title,
                description: videoData.snippet?.description || undefined,
                thumbnailUrl: videoData.snippet?.thumbnails?.default?.url || undefined,
                youtubeUrl: `https://www.youtube.com/watch?v=${videoData.id}`,
                privacyStatus: videoData.status?.privacyStatus || 'private',
            };

        } catch (error) {
            logger.error('Error uploading video to YouTube:', {
                error: error instanceof Error ? error.message : error,
                filePath,
                title: options.title,
            });

            throw error;
        }
    }

    /**
     * Delete video from YouTube
     * @param videoId - YouTube video ID
     */
    public async deleteVideoFromYouTube(videoId: string): Promise<void> {
        try {
            const youtube = getYouTubeClient();

            await youtube.videos.delete({
                id: videoId,
            });

            logger.info('Video deleted from YouTube', { videoId });

        } catch (error) {
            logger.error('Error deleting video from YouTube:', {
                error: error instanceof Error ? error.message : error,
                videoId,
            });

            throw error;
        }
    }

    /**
     * Update video privacy status
     * @param videoId - YouTube video ID
     * @param privacyStatus - New privacy status
     */
    public async updateVideoPrivacy(
        videoId: string,
        privacyStatus: 'private' | 'unlisted' | 'public'
    ): Promise<void> {
        try {
            const youtube = getYouTubeClient();

            await youtube.videos.update({
                part: ['status'],
                requestBody: {
                    id: videoId,
                    status: {
                        privacyStatus,
                    },
                },
            });

            logger.info('Video privacy updated', { videoId, privacyStatus });

        } catch (error) {
            logger.error('Error updating video privacy:', {
                error: error instanceof Error ? error.message : error,
                videoId,
            });

            throw error;
        }
    }

    /**
     * Get video details from YouTube
     * @param videoId - YouTube video ID
     */
    public async getVideoDetails(videoId: string) {
        try {
            const youtube = getYouTubeClient();

            const response = await youtube.videos.list({
                part: ['snippet', 'status', 'statistics'],
                id: [videoId],
            });

            const video = response.data.items?.[0];

            if (!video) {
                throw new Error('Video not found on YouTube');
            }

            return {
                videoId: video.id,
                title: video.snippet?.title,
                description: video.snippet?.description,
                thumbnailUrl: video.snippet?.thumbnails?.high?.url,
                youtubeUrl: `https://www.youtube.com/watch?v=${video.id}`,
                privacyStatus: video.status?.privacyStatus,
                viewCount: video.statistics?.viewCount,
                likeCount: video.statistics?.likeCount,
            };

        } catch (error) {
            logger.error('Error fetching video details:', {
                error: error instanceof Error ? error.message : error,
                videoId,
            });

            throw error;
        }
    }

    /**
     * Cleanup local video file after successful YouTube upload
     * @param filePath - Local file path to delete
     */
    public cleanupLocalFile(filePath: string): void {
        try {
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                logger.info('Local video file cleaned up', { filePath });
            }
        } catch (error) {
            logger.error('Error cleaning up local file:', {
                error: error instanceof Error ? error.message : error,
                filePath,
            });
        }
    }
}

export default new YouTubeUploadService();
