import { Request, Response } from 'express';
import { getUserFromToken } from '../middlewares/rbac';
import { StudentTimeTrackingRepository, TimeSpentSummary } from '../repositories/StudentTimeTrackerRepository';
import { StudentTimeTracking } from '../entities/StudentTimeTracker';
import logger from '../utils/logger';
import { FeatureCode } from '../types/studentFeature.type';
import AppDataSource from '../ormconfig';
import { param } from '../utils/param';

const timeTrackingRepository = new StudentTimeTrackingRepository();

export class StudentTimeTrackingController {
    public async saveTimeTracking(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const { keycloakId } = user;
            const { feature, seconds } = req.body;

            // Validate required fields
            if (!feature || !seconds) {
                return res.status(400).json({
                    message: 'Missing required fields: feature, seconds'
                });
            }

            // Validate feature enum
            if (!Object.values(FeatureCode).includes(feature)) {
                return res.status(400).json({
                    message: 'Invalid feature code'
                });
            }

            // Validate seconds is a positive number
            if (typeof seconds !== 'number' || seconds <= 0) {
                return res.status(400).json({
                    message: 'Seconds must be a positive number'
                });
            }

            // Save student time spent to database
            const timeTrackData = {
                userId: keycloakId,
                feature,
                seconds
            };

            const savedTimeTrackId = await timeTrackingRepository.updateTimeSpent(timeTrackData);

            if (!savedTimeTrackId) {
                return res.status(400).json({
                    message: 'Invalid time tracking data'
                });
            }

            logger.info(`Saved time spent for ${feature} feature successfully: ${savedTimeTrackId}`);

            return res.status(201).json({
                message: "Time track saved successfully",
                data: {
                    id: savedTimeTrackId,
                    feature,
                    seconds
                }
            });
        } catch (error) {
            logger.error('Error saving time track for student:', error);
            return res.status(500).json({
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async getUserTimeSpent(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const { keycloakId } = user;
            const { type } = req.params;
            const { feature, period } = req.query;

            // Handle array type for params
            const typeStr = Array.isArray(type) ? type[0] : type;

            // Validate type parameter
            if (!typeStr || !['all', 'single', 'summary'].includes(typeStr)) {
                return res.status(400).json({
                    message: 'Invalid type. Must be "all", "single", or "summary"'
                });
            }

            // Only daily period is supported now
            const periodStr = 'daily';

            let result: StudentTimeTracking[] | TimeSpentSummary[];
            let message;

            switch (typeStr) {
                case 'all':
                    result = await timeTrackingRepository.getAllUserTimeSpent(keycloakId);
                    message = 'All features time tracking retrieved successfully for today';
                    break;

                case 'single':
                    const featureStr = Array.isArray(feature) ? feature[0] as string : feature as string;
                    if (!featureStr) {
                        return res.status(400).json({
                            message: 'Feature query parameter is required for single feature tracking'
                        });
                    }

                    if (!Object.values(FeatureCode).includes(featureStr as FeatureCode)) {
                        return res.status(400).json({
                            message: 'Invalid feature code'
                        });
                    }

                    result = await timeTrackingRepository.getSingleUserFeatureTimeSpent(keycloakId, featureStr as FeatureCode);
                    message = `${featureStr} time tracking retrieved successfully for today`;
                    break;

                case 'summary':
                    result = await timeTrackingRepository.getTimeSpentSummary(keycloakId);
                    message = 'Time tracking summary retrieved successfully for today';
                    break;

                default:
                    return res.status(400).json({
                        message: 'Invalid request type'
                    });
            }

            // Format the response data
            const formattedResult = Array.isArray(result) ? result.map(item => {
                if (typeStr === 'summary') {
                    const summaryItem = item as TimeSpentSummary;
                    return {
                        feature: summaryItem.feature,
                        totalTimeSpent: parseInt(summaryItem.totalTimeSpent),
                        activeDays: parseInt(summaryItem.activeDays),
                        avgTimePerDay: Math.round(parseFloat(summaryItem.avgTimePerDay)),
                        lastActiveDate: summaryItem.lastActiveDate,
                        totalTimeSpentFormatted: this.formatTime(parseInt(summaryItem.totalTimeSpent))
                    };
                } else {
                    const trackingItem = item as StudentTimeTracking;
                    return {
                        id: trackingItem.id,
                        feature: trackingItem.feature,
                        trackedDate: trackingItem.trackedDate,
                        timeSpent: trackingItem.timeSpent,
                        timeSpentFormatted: this.formatTime(trackingItem.timeSpent),
                        createdAt: trackingItem.createdAt,
                        updatedAt: trackingItem.updatedAt
                    };
                }
            }) : result;

            return res.status(200).json({
                message,
                data: formattedResult,
                count: Array.isArray(formattedResult) ? formattedResult.length : 1,
                period: 'daily',
                type: typeStr
            });

        } catch (error) {
            logger.error('Error retrieving time tracking data:', error);
            return res.status(500).json({
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    // Helper method to format seconds into readable time
    private formatTime(seconds: number): string {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const remainingSeconds = seconds % 60;

        if (hours > 0) {
            return `${hours}h ${minutes}m ${remainingSeconds}s`;
        } else if (minutes > 0) {
            return `${minutes}m ${remainingSeconds}s`;
        } else {
            return `${remainingSeconds}s`;
        }
    }

    public async getStudentTimeSpent(req: Request, res: Response): Promise<Response> {
        try {
            const user = getUserFromToken(req);
            if (!user) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const type = param(req.params.type);
            const studentId = param(req.params.studentId);
            const { feature } = req.query;

            logger.info(`📊 Getting time spent for student: ${studentId}, type: ${type}`);

            // Validate type parameter
            if (!type || !['all', 'single', 'summary'].includes(type)) {
                return res.status(400).json({
                    message: 'Invalid type. Must be "all", "single", or "summary"'
                });
            }

            // Get the student profile to find the associated user's keycloakId
            const studentProfileRepository = AppDataSource.getRepository('StudentProfile');
            const studentProfile = await studentProfileRepository.findOne({
                where: { id: studentId },
                relations: ['user']
            });

            if (!studentProfile) {
                logger.warn(`❌ Student profile not found: ${studentId}`);
                return res.status(404).json({
                    message: 'Student profile not found'
                });
            }

            if (!studentProfile.user) {
                logger.warn(`❌ User not found for student profile: ${studentId}`);
                return res.status(404).json({
                    message: 'User not found for student profile'
                });
            }

            const studentKeycloakId = studentProfile.user.keycloakId;
            logger.info(`✅ Found student keycloakId: ${studentKeycloakId}`);

            // Only daily period is supported now
            const periodStr = 'daily';

            let result: StudentTimeTracking[] | TimeSpentSummary[];
            let message;

            switch (type) {
                case 'all':
                    result = await timeTrackingRepository.getAllUserTimeSpent(studentKeycloakId);
                    message = 'All features time tracking retrieved successfully for today';
                    logger.info(`✅ Retrieved ${result.length} time tracking records for student`);
                    break;

                case 'single':
                    const featureStr = Array.isArray(feature) ? feature[0] as string : feature as string;
                    if (!featureStr) {
                        return res.status(400).json({
                            message: 'Feature query parameter is required for single feature tracking'
                        });
                    }

                    if (!Object.values(FeatureCode).includes(featureStr as FeatureCode)) {
                        return res.status(400).json({
                            message: 'Invalid feature code'
                        });
                    }

                    result = await timeTrackingRepository.getSingleUserFeatureTimeSpent(studentKeycloakId, featureStr as FeatureCode);
                    message = `${featureStr} time tracking retrieved successfully for today`;
                    break;

                case 'summary':
                    result = await timeTrackingRepository.getTimeSpentSummary(studentKeycloakId);
                    message = 'Time tracking summary retrieved successfully for today';
                    break;

                default:
                    return res.status(400).json({
                        message: 'Invalid request type'
                    });
            }

            // Format the response data
            const formattedResult = Array.isArray(result) ? result.map(item => {
                if (type === 'summary') {
                    const summaryItem = item as TimeSpentSummary;
                    return {
                        feature: summaryItem.feature,
                        totalTimeSpent: parseInt(summaryItem.totalTimeSpent),
                        activeDays: parseInt(summaryItem.activeDays),
                        avgTimePerDay: Math.round(parseFloat(summaryItem.avgTimePerDay)),
                        lastActiveDate: summaryItem.lastActiveDate,
                        totalTimeSpentFormatted: this.formatTime(parseInt(summaryItem.totalTimeSpent))
                    };
                } else {
                    const trackingItem = item as StudentTimeTracking;
                    return {
                        id: trackingItem.id,
                        feature: trackingItem.feature,
                        trackedDate: trackingItem.trackedDate,
                        timeSpent: trackingItem.timeSpent,
                        timeSpentFormatted: this.formatTime(trackingItem.timeSpent),
                        createdAt: trackingItem.createdAt,
                        updatedAt: trackingItem.updatedAt
                    };
                }
            }) : result;

            return res.status(200).json({
                message,
                data: formattedResult,
                count: Array.isArray(formattedResult) ? formattedResult.length : 1,
                period: 'daily',
                type: type
            });

        } catch (error) {
            logger.error('❌ Error retrieving student time tracking data:', error);
            return res.status(500).json({
                message: 'Internal server error',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}