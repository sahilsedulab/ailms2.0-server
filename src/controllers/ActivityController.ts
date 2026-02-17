import { Request, Response } from 'express';
import { ActivityRepository } from '../repositories/ActivityRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';
import { UserRepository } from '../repositories/UserRepository';
import { NoticeRepository } from '../repositories/NoticeRepository';
import { TestRepository } from '../repositories/TestRepository';
import { ParentChildLinkRepository } from '../repositories/ParentChildLinkRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { param } from '../utils/param';
import { In } from 'typeorm';

export class ActivityController {
    private activityRepository: ActivityRepository;
    private studentProfileRepository: StudentProfileRepository;
    private userRepository: UserRepository;
    private noticeRepository: NoticeRepository;
    private testRepository: TestRepository;
    private parentChildLinkRepository: ParentChildLinkRepository;

    constructor() {
        this.activityRepository = new ActivityRepository();
        this.studentProfileRepository = new StudentProfileRepository();
        this.userRepository = new UserRepository();
        this.noticeRepository = new NoticeRepository();
        this.testRepository = new TestRepository();
        this.parentChildLinkRepository = new ParentChildLinkRepository();
    }

    /**
     * Get activities for the authenticated user
     * GET /api/activities
     * Query params: page, limit
     */
    getActivities = async (req: Request, res: Response): Promise<void> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            console.log("Keycloak Id:", keycloakId);
            
            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            // Get user by keycloakId
            const user = await this.userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            // Get student profile by userId
            const profile = await this.studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                res.status(404).json({ message: 'Student profile not found. Activities are only available for students.' });
                return;
            }

            console.log("Student Profile ID:", profile.id);

            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 20;

            // Use profile.id (StudentProfile ID) instead of keycloakId
            const result = await this.activityRepository.getActivitiesByRecipient(profile.id, page, limit);

            // Fetch notice and test data for activities that need them
            const noticeIds = result.activities
                .filter(activity => activity.noticeId)
                .map(activity => activity.noticeId!);
            
            const testIds = result.activities
                .filter(activity => activity.testId)
                .map(activity => activity.testId!);

            const parentLinkIds = result.activities
                .filter(activity => activity.parentLinkId)
                .map(activity => activity.parentLinkId!);

            // Fetch notices, tests, and parent links in parallel
            const [notices, tests, parentLinks] = await Promise.all([
                noticeIds.length > 0 ? this.noticeRepository.findByIds(noticeIds) : [],
                testIds.length > 0 ? this.testRepository.findByIds(testIds) : [],
                parentLinkIds.length > 0 ? this.parentChildLinkRepository.findByIds(parentLinkIds) : []
            ]);

            // Get unique actor IDs by type
            const studentActorIds = result.activities
                .filter(activity => activity.actorType === 'student')
                .map(activity => activity.actorId);
            
            const userActorIds = result.activities
                .filter(activity => activity.actorType === 'user')
                .map(activity => activity.actorId);

            // Fetch actors individually (simpler approach)
            const studentActorPromises = studentActorIds.map(id => 
                this.studentProfileRepository.findById(id)
            );
            const userActorPromises = userActorIds.map(id => 
                this.userRepository.findById(id)
            );

            const [studentActorResults, userActorResults] = await Promise.all([
                Promise.all(studentActorPromises),
                Promise.all(userActorPromises)
            ]);

            // Filter out null results
            const studentActors = studentActorResults.filter(actor => actor !== null);
            const userActors = userActorResults.filter(actor => actor !== null);

            // Create lookup maps for quick access
            const noticeMap = new Map(notices.map(notice => [notice.id, notice]));
            const testMap = new Map(tests.map(test => [test.id, test]));
            const parentLinkMap = new Map(parentLinks.map(link => [link.id, link]));
            const studentActorMap = new Map(studentActors.map(actor => [actor.id, actor]));
            const userActorMap = new Map(userActors.map(actor => [actor.id, actor]));

            // Format activities for frontend
            const formattedActivities = result.activities.map(activity => {
                // Get actor data based on actorType
                let actorData = null;
                if (activity.actorType === 'student' && studentActorMap.has(activity.actorId)) {
                    const studentActor = studentActorMap.get(activity.actorId)!;
                    actorData = {
                        id: studentActor.id,
                        username: studentActor.username,
                        fullName: studentActor.user?.fullname,
                        profilePicture: studentActor.profilePicture,
                        type: 'student'
                    };
                } else if (activity.actorType === 'user' && userActorMap.has(activity.actorId)) {
                    const userActor = userActorMap.get(activity.actorId)!;
                    actorData = {
                        id: userActor.id,
                        username: null, // Users don't have usernames
                        fullName: userActor.fullname,
                        profilePicture: null, // Users don't have profile pictures
                        type: 'user'
                    };
                }

                return {
                    id: activity.id,
                    type: activity.type,
                    actorType: activity.actorType,
                    isRead: activity.isRead,
                    createdAt: activity.createdAt,
                    noticeId: activity.noticeId,
                    testId: activity.testId,
                    parentLinkId: activity.parentLinkId,
                    actor: actorData,
                    secondaryActor: activity.secondaryActor ? {
                        id: activity.secondaryActor.id,
                        username: activity.secondaryActor.username,
                        fullName: activity.secondaryActor.user?.fullname,
                        profilePicture: activity.secondaryActor.profilePicture
                    } : null,
                    post: activity.post ? {
                        id: activity.post.id,
                        caption: activity.post.caption,
                        type: activity.post.type,
                        imageUrls: activity.post.imageUrls
                    } : null,
                    comment: activity.comment ? {
                        id: activity.comment.id,
                        content: activity.comment.content
                    } : null,
                    notice: activity.noticeId && noticeMap.has(activity.noticeId) ? {
                        id: activity.noticeId,
                        title: noticeMap.get(activity.noticeId)!.title,
                        message: noticeMap.get(activity.noticeId)!.message
                    } : null,
                    test: activity.testId && testMap.has(activity.testId) ? {
                        id: activity.testId,
                        testname: testMap.get(activity.testId)!.testname,
                        test_duration: testMap.get(activity.testId)!.test_duration
                    } : null,
                    parentLink: activity.parentLinkId && parentLinkMap.has(activity.parentLinkId) ? {
                        id: activity.parentLinkId,
                        parentName: parentLinkMap.get(activity.parentLinkId)!.parent?.fullname,
                        parentEmail: parentLinkMap.get(activity.parentLinkId)!.parent?.email,
                        parentMobile: parentLinkMap.get(activity.parentLinkId)!.parent?.mobileNumber,
                        relationshipType: parentLinkMap.get(activity.parentLinkId)!.relationshipType
                    } : null
                };
            });

            logger.info(`Retrieved ${result.activities.length} activities for user ${keycloakId}`);

            res.status(200).json({
                activities: formattedActivities,
                pagination: {
                    page: result.page,
                    limit,
                    total: result.total,
                    totalPages: result.totalPages
                }
            });
        } catch (error) {
            logger.error('Error getting activities:', error);
            res.status(500).json({ message: 'Failed to retrieve activities' });
        }
    };

    /**
     * Get unread activity count
     * GET /api/activities/unread-count
     */
    getUnreadCount = async (req: Request, res: Response): Promise<void> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            // Get user and profile
            const user = await this.userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const profile = await this.studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                res.status(404).json({ message: 'Student profile not found' });
                return;
            }

            const count = await this.activityRepository.getUnreadCount(profile.id);

            res.status(200).json({ unreadCount: count });
        } catch (error) {
            logger.error('Error getting unread count:', error);
            res.status(500).json({ message: 'Failed to retrieve unread count' });
        }
    };

    /**
     * Mark a specific activity as read
     * PATCH /api/activities/:activityId/read
     */
    markAsRead = async (req: Request, res: Response): Promise<void> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            // Get user and profile
            const user = await this.userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const profile = await this.studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                res.status(404).json({ message: 'Student profile not found' });
                return;
            }

            const activityId = param(req.params.activityId);

            const success = await this.activityRepository.markAsRead(activityId, profile.id);

            if (!success) {
                res.status(404).json({ message: 'Activity not found' });
                return;
            }

            logger.info(`Activity ${activityId} marked as read by profile ${profile.id}`);
            res.status(200).json({ message: 'Activity marked as read' });
        } catch (error) {
            logger.error('Error marking activity as read:', error);
            res.status(500).json({ message: 'Failed to mark activity as read' });
        }
    };

    /**
     * Mark all activities as read
     * PATCH /api/activities/read-all
     */
    markAllAsRead = async (req: Request, res: Response): Promise<void> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            // Get user and profile
            const user = await this.userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const profile = await this.studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                res.status(404).json({ message: 'Student profile not found' });
                return;
            }

            await this.activityRepository.markAllAsRead(profile.id);

            logger.info(`All activities marked as read for profile ${profile.id}`);
            res.status(200).json({ message: 'All activities marked as read' });
        } catch (error) {
            logger.error('Error marking all activities as read:', error);
            res.status(500).json({ message: 'Failed to mark all activities as read' });
        }
    };

    /**
     * Delete a specific activity
     * DELETE /api/activities/:activityId
     */
    deleteActivity = async (req: Request, res: Response): Promise<void> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            // Get user and profile
            const user = await this.userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const profile = await this.studentProfileRepository.findByUserId(user.id);
            if (!profile) {
                res.status(404).json({ message: 'Student profile not found' });
                return;
            }

            const activityId = param(req.params.activityId);

            const success = await this.activityRepository.deleteActivity(activityId, profile.id);

            if (!success) {
                res.status(404).json({ message: 'Activity not found' });
                return;
            }

            logger.info(`Activity ${activityId} deleted by profile ${profile.id}`);
            res.status(200).json({ message: 'Activity deleted' });
        } catch (error) {
            logger.error('Error deleting activity:', error);
            res.status(500).json({ message: 'Failed to delete activity' });
        }
    };
}
