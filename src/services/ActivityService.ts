import { ActivityRepository } from '../repositories/ActivityRepository';
import { FollowRepository } from '../repositories/FollowRepository';
import { ActivityType, ActorType } from '../entities/Activity';
import logger from '../utils/logger';
import { UserRepository } from '../repositories/UserRepository';
import { SubjectRepository } from '../repositories/OrganizationRepository';
import { StudentProfileRepository } from '../repositories/StudentProfileRepository';

export class ActivityService {
    private activityRepository: ActivityRepository;
    private followRepository: FollowRepository;
    private userRepository: UserRepository;
    private subjectRepository: SubjectRepository;
    private studentProfileRepository: StudentProfileRepository;

    constructor() {
        this.activityRepository = new ActivityRepository();
        this.followRepository = new FollowRepository();
        this.userRepository = new UserRepository();
        this.subjectRepository = new SubjectRepository();
        this.studentProfileRepository = new StudentProfileRepository();
    }

    /**
     * Create activity to show user when someone follows his/her profile
     */

    async createFollowActivity(followerId: string, followingId: string): Promise<void> {
        try {
            await this.activityRepository.createActivity({
                recipientId: followingId,
                actorId: followerId,
                actorType: ActorType.STUDENT,
                type: ActivityType.NEW_FOLLOWER
            });
            logger.info(`Follow activity created: ${followerId} Started following ${followingId}`);
        } catch (error) {
            logger.error('Error creating follow activity:', error);
        }
    }


    /**
     * Create activity when someone likes a post
     */
    async createLikeActivity(postId: string, postAuthorId: string, likerId: string): Promise<void> {
        try {
            // Don't create activity if user likes their own post
            if (postAuthorId === likerId) {
                return;
            }

            // Check if activity already exists
            const exists = await this.activityRepository.activityExists({
                recipientId: postAuthorId,
                actorId: likerId,
                actorType: ActorType.STUDENT,
                type: ActivityType.LIKE,
                postId
            });

            if (!exists) {
                await this.activityRepository.createActivity({
                    recipientId: postAuthorId,
                    actorId: likerId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.LIKE,
                    postId
                });
                logger.info(`Like activity created: ${likerId} liked post ${postId}`);
            }

            // Check for mutual following activity
            await this.createMutualFollowingActivity(postAuthorId, likerId, ActivityType.MUTUAL_LIKE, postId);
        } catch (error) {
            logger.error('Error creating like activity:', error);
        }
    }

    /**
     * Create activity when someone comments on a post
     */
    async createCommentActivity(
        postId: string,
        postAuthorId: string,
        commenterId: string,
        commentId: string
    ): Promise<void> {
        try {
            // Don't create activity if user comments on their own post
            if (postAuthorId === commenterId) {
                return;
            }

            await this.activityRepository.createActivity({
                recipientId: postAuthorId,
                actorId: commenterId,
                actorType: ActorType.STUDENT,
                type: ActivityType.COMMENT,
                postId,
                commentId
            });
            logger.info(`Comment activity created: ${commenterId} commented on post ${postId}`);

            // Check for mutual following activity
            await this.createMutualFollowingActivity(
                postAuthorId,
                commenterId,
                ActivityType.MUTUAL_COMMENT,
                postId,
                commentId
            );
        } catch (error) {
            logger.error('Error creating comment activity:', error);
        }
    }

    /**
     * Create activity when someone replies to a comment
     */
    async createReplyActivity(
        postId: string,
        commentId: string,
        commentAuthorId: string,
        replierId: string
    ): Promise<void> {
        try {
            // Don't create activity if user replies to their own comment
            if (commentAuthorId === replierId) {
                return;
            }

            await this.activityRepository.createActivity({
                recipientId: commentAuthorId,
                actorId: replierId,
                actorType: ActorType.STUDENT,
                type: ActivityType.REPLY,
                postId,
                commentId
            });
            logger.info(`Reply activity created: ${replierId} replied to comment ${commentId}`);
        } catch (error) {
            logger.error('Error creating reply activity:', error);
        }
    }

    /**
     * Create activity when someone you follow creates a new post
     */
    async createNewPostActivity(postId: string, authorId: string): Promise<void> {
        try {
            // Get all followers of the author
            const followers = await this.followRepository.getFollowers(authorId, 1, 1000);

            // Create activity for each follower
            const activityPromises = followers.followers.map(follower =>
                this.activityRepository.createActivity({
                    recipientId: follower.follower.id,
                    actorId: authorId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.NEW_POST,
                    postId
                })
            );

            await Promise.all(activityPromises);
            logger.info(`New post activities created for ${followers.followers.length} followers`);
        } catch (error) {
            logger.error('Error creating new post activities:', error);
        }
    }

    /**
     * Create activity for mutual following interactions
     * When a mutual following likes/comments on another mutual following's post
     */
    private async createMutualFollowingActivity(
        postAuthorId: string,
        actorId: string,
        type: ActivityType.MUTUAL_LIKE | ActivityType.MUTUAL_COMMENT | ActivityType.MUTUAL_REPLY | ActivityType.MUTUAL_COMMENT_LIKE | ActivityType.MUTUAL_REPLY_LIKE,
        postId: string,
        commentId?: string
    ): Promise<void> {
        try {
            // Check if both users follow each other
            const isMutual = await this.followRepository.areMutualFollowers(postAuthorId, actorId);

            if (!isMutual) {
                return;
            }

            // Get all mutual followers (people who follow both the post author and the actor)
            const mutualFollowers = await this.getMutualFollowers(postAuthorId, actorId);

            // Create activity for each mutual follower
            const activityPromises = mutualFollowers.map(followerId =>
                this.activityRepository.createActivity({
                    recipientId: followerId,
                    actorId: actorId,
                    actorType: ActorType.STUDENT,
                    type,
                    postId,
                    commentId,
                    secondaryActorId: postAuthorId
                })
            );

            await Promise.all(activityPromises);
            logger.info(`Mutual following activities created for ${mutualFollowers.length} users`);
        } catch (error) {
            logger.error('Error creating mutual following activity:', error);
        }
    }

    /**
     * Get users who follow both user1 and user2
     */
    private async getMutualFollowers(user1Id: string, user2Id: string): Promise<string[]> {
        try {
            const user1Followers = await this.followRepository.getFollowers(user1Id, 1, 1000);
            const user2Followers = await this.followRepository.getFollowers(user2Id, 1, 1000);

            const user1FollowerIds = new Set(user1Followers.followers.map(f => f.follower.id));
            const user2FollowerIds = user2Followers.followers.map(f => f.follower.id);

            // Find common followers
            const mutualFollowers = user2FollowerIds.filter(id => user1FollowerIds.has(id));

            return mutualFollowers;
        } catch (error) {
            logger.error('Error getting mutual followers:', error);
            return [];
        }
    }

    /**
     * Create activity when someone likes a comment
     */
    async createCommentLikeActivity(
        postId: string,
        commentId: string,
        commentAuthorId: string,
        likerId: string
    ): Promise<void> {
        try {
            // Don't create activity if user likes their own comment
            if (commentAuthorId === likerId) {
                return;
            }

            // Check if activity already exists
            const exists = await this.activityRepository.activityExists({
                recipientId: commentAuthorId,
                actorId: likerId,
                actorType: ActorType.STUDENT,
                type: ActivityType.COMMENT_LIKE,
                postId,
                commentId
            });

            if (!exists) {
                await this.activityRepository.createActivity({
                    recipientId: commentAuthorId,
                    actorId: likerId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.COMMENT_LIKE,
                    postId,
                    commentId
                });
                logger.info(`Comment like activity created: ${likerId} liked comment ${commentId}`);
            }

            // Check for mutual following activity
            await this.createMutualFollowingActivity(
                commentAuthorId,
                likerId,
                ActivityType.MUTUAL_COMMENT_LIKE,
                postId,
                commentId
            );
        } catch (error) {
            logger.error('Error creating comment like activity:', error);
        }
    }

    /**
     * Create activity when someone likes a reply
     */
    async createReplyLikeActivity(
        postId: string,
        commentId: string,
        replyId: string,
        replyAuthorId: string,
        likerId: string
    ): Promise<void> {
        try {
            // Don't create activity if user likes their own reply
            if (replyAuthorId === likerId) {
                return;
            }

            // Check if activity already exists
            const exists = await this.activityRepository.activityExists({
                recipientId: replyAuthorId,
                actorId: likerId,
                actorType: ActorType.STUDENT,
                type: ActivityType.REPLY_LIKE,
                postId,
                commentId,
                replyId
            });

            if (!exists) {
                await this.activityRepository.createActivity({
                    recipientId: replyAuthorId,
                    actorId: likerId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.REPLY_LIKE,
                    postId,
                    commentId,
                    replyId
                });
                logger.info(`Reply like activity created: ${likerId} liked reply ${replyId}`);
            }

            // Check for mutual following activity
            await this.createMutualFollowingActivity(
                replyAuthorId,
                likerId,
                ActivityType.MUTUAL_REPLY_LIKE,
                postId,
                commentId
            );
        } catch (error) {
            logger.error('Error creating reply like activity:', error);
        }
    }

    /**
     * Create activity when someone likes a story
     */
    async createStoryLikeActivity(
        storyId: string,
        storyAuthorId: string,
        likerId: string
    ): Promise<void> {
        try {
            // Don't create activity if user likes their own story
            if (storyAuthorId === likerId) {
                return;
            }

            // Check if activity already exists
            const exists = await this.activityRepository.activityExists({
                recipientId: storyAuthorId,
                actorId: likerId,
                actorType: ActorType.STUDENT,
                type: ActivityType.STORY_LIKE,
                storyId
            });

            if (!exists) {
                await this.activityRepository.createActivity({
                    recipientId: storyAuthorId,
                    actorId: likerId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.STORY_LIKE,
                    storyId
                });
                logger.info(`Story like activity created: ${likerId} liked story ${storyId}`);
            }

            // Check for mutual following activity
            await this.createMutualStoryLikeActivity(storyAuthorId, likerId, storyId);
        } catch (error) {
            logger.error('Error creating story like activity:', error);
        }
    }

    /**
     * Create mutual following activity for story likes
     */
    private async createMutualStoryLikeActivity(
        storyAuthorId: string,
        likerId: string,
        storyId: string
    ): Promise<void> {
        try {
            // Check if both users follow each other
            const isMutual = await this.followRepository.areMutualFollowers(storyAuthorId, likerId);

            if (!isMutual) {
                return;
            }

            // Get all mutual followers (people who follow both the story author and the liker)
            const mutualFollowers = await this.getMutualFollowers(storyAuthorId, likerId);

            // Create activity for each mutual follower
            const activityPromises = mutualFollowers.map(followerId =>
                this.activityRepository.createActivity({
                    recipientId: followerId,
                    actorId: likerId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.MUTUAL_STORY_LIKE,
                    storyId,
                    secondaryActorId: storyAuthorId
                })
            );

            await Promise.all(activityPromises);
            logger.info(`Mutual story like activities created for ${mutualFollowers.length} users`);
        } catch (error) {
            logger.error('Error creating mutual story like activity:', error);
        }
    }

    /**
     * Delete activities older than specified days
     * NOTE: This method is kept for backward compatibility but should not be used
     * Activities are now kept permanently for "My Activity" section
     */
    async deleteOldActivities(daysOld: number = 30): Promise<number> {
        try {
            // Disabled: Activities are now kept permanently
            logger.info(`Activity auto-deletion is disabled. Activities are kept permanently.`);
            return 0;
        } catch (error) {
            logger.error('Error in deleteOldActivities:', error);
            return 0;
        }
    }

    async createDepartmentStudyMaterialActivity(
        uploaderId: string,
        subjectId: string,
        materialId: string,
        action: 'upload' | 'update'
    ): Promise<void> {
        try {
            // 1. Find the Subject to get the Department ID
            const subject = await this.subjectRepository.findById(subjectId);

            if (!subject || !subject.departmentId) {
                logger.warn(`Subject ${subjectId} not found or has no department linked. Skipping activity.`);
                return;
            }

            const departmentId = subject.departmentId;

            // 2. Find all active students in that Department
            const students = await this.userRepository.findStudentsByDepartmentId(departmentId);

            if (!students || students.length === 0) {
                logger.info(`No students found in Department ${departmentId}, skipping activity creation.`);
                return;
            }

            // 3. Create activity for each student
            // This runs in parallel for speed
            const activityPromises = students.map(student => 
                this.activityRepository.createActivity({
                    recipientId: student.id, // Student ID
                    actorId: uploaderId,     // HOD or Faculty ID
                    actorType: ActorType.USER, // HOD/Faculty are users, not students
                    type: ActivityType.NEW_STUDY_MATERIAL,
                    studyMaterialId: materialId
                })
            );

            await Promise.all(activityPromises);
            
            logger.info(
                `Study Material ${action} activity created for ${students.length} students in Dept ${departmentId}`
            );

        } catch (error) {
            logger.error('Error creating department study material activity:', error);
        }
    }

    /**
     * Create activity when User A challenges User B
     */
    async createChallengeReceivedActivity(
        challengerId: string,
        opponentId: string,
        challengeId: string,
        subject: string
    ): Promise<void> {
        try {
            await this.activityRepository.createActivity({
                recipientId: opponentId,
                actorId: challengerId,
                actorType: ActorType.STUDENT,
                type: ActivityType.CHALLENGE_RECEIVED,
                challengeId: challengeId
            });
            logger.info(`Challenge sent: ${challengerId} challenged ${opponentId} in ${subject}`);
        } catch (error) {
            logger.error('Error creating challenge activity:', error);
        }
    }

    /**
     * NEW: Create activities when a challenge is completed (Winner/Loser)
     */
    async createChallengeResultActivity(
        winnerId: string,
        loserId: string,
        challengeId: string,
        isTie: boolean = false
    ): Promise<void> {
        try {
            if (isTie) {
                // Notify both of a tie
                await Promise.all([
                    this.activityRepository.createActivity({
                        recipientId: winnerId,
                        actorId: loserId, // The other player
                        actorType: ActorType.STUDENT,
                        type: ActivityType.CHALLENGE_TIED,
                        challengeId
                    }),
                    this.activityRepository.createActivity({
                        recipientId: loserId,
                        actorId: winnerId,
                        actorType: ActorType.STUDENT,
                        type: ActivityType.CHALLENGE_TIED,
                        challengeId
                    })
                ]);
            } else {
                // Notify Winner
                await this.activityRepository.createActivity({
                    recipientId: winnerId,
                    actorId: loserId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.CHALLENGE_WON,
                    challengeId
                });

                // Notify Loser
                await this.activityRepository.createActivity({
                    recipientId: loserId,
                    actorId: winnerId,
                    actorType: ActorType.STUDENT,
                    type: ActivityType.CHALLENGE_LOST,
                    challengeId
                });
            }
            logger.info(`Challenge ${challengeId} results processed.`);
        } catch (error) {
            logger.error('Error creating challenge result activity:', error);
        }
    }

    /**
     * Create activity when a challenge is declined
     */
    async createChallengeDeclinedActivity(
        opponentId: string,
        challengerId: string,
        challengeId: string,
        subject: string
    ): Promise<void> {
        try {
            await this.activityRepository.createActivity({
                recipientId: challengerId,
                actorId: opponentId,
                actorType: ActorType.STUDENT,
                type: ActivityType.CHALLENGE_DECLINED,
                challengeId
            });
            logger.info(`Challenge ${challengeId} declined notification sent to ${challengerId}`);
        } catch (error) {
            logger.error('Error creating challenge declined activity:', error);
        }
    }

    /**
     * Create activity when a department notice is added for students
     */
    async createDepartmentNoticeActivity(
        creatorId: string,
        noticeId: string,
        departmentId: string
    ): Promise<void> {
        try {
            // Find all active students in the department
            const students = await this.userRepository.findStudentsByDepartmentId(departmentId);

            if (!students || students.length === 0) {
                logger.info(`No students found in Department ${departmentId}, skipping notice activity creation.`);
                return;
            }

            // Get student profile IDs for each user
            const studentProfilePromises = students.map(student => 
                this.studentProfileRepository.findByUserId(student.id)
            );
            const studentProfiles = await Promise.all(studentProfilePromises);
            
            // Filter out null profiles
            const validStudentProfiles = studentProfiles.filter(profile => profile !== null);

            if (validStudentProfiles.length === 0) {
                logger.info(`No student profiles found for Department ${departmentId}, skipping notice activity creation.`);
                return;
            }

            // Create activity for each student profile in the department
            // Use USER actor type since creator is HOD/faculty (not student)
            const activityPromises = validStudentProfiles.map(studentProfile => 
                this.activityRepository.createActivity({
                    recipientId: studentProfile!.id, // Student profile ID
                    actorId: creatorId,              // User ID (HOD/faculty)
                    actorType: ActorType.USER,       // Actor is a user, not student profile
                    type: ActivityType.NEW_DEPARTMENT_NOTICE,
                    noticeId: noticeId
                })
            );

            await Promise.all(activityPromises);
            
            logger.info(
                `Department notice activity created for ${validStudentProfiles.length} students in Department ${departmentId}`
            );

        } catch (error) {
            logger.error('Error creating department notice activity:', error);
        }
    }

    /**
     * Create activity when a test is created for students
     */
    async createMyTestActivity(
        creatorId: string,
        testId: string,
        subjectId: string
    ): Promise<void> {
        try {
            // Find the Subject to get the Department ID
            const subject = await this.subjectRepository.findById(subjectId);

            if (!subject || !subject.departmentId) {
                logger.warn(`Subject ${subjectId} not found or has no department linked. Skipping test activity.`);
                return;
            }

            const departmentId = subject.departmentId;

            // Find all active students in that Department
            const students = await this.userRepository.findStudentsByDepartmentId(departmentId);

            if (!students || students.length === 0) {
                logger.info(`No students found in Department ${departmentId}, skipping test activity creation.`);
                return;
            }

            // Get student profile IDs for each user
            const studentProfilePromises = students.map(student => 
                this.studentProfileRepository.findByUserId(student.id)
            );
            const studentProfiles = await Promise.all(studentProfilePromises);
            
            // Filter out null profiles
            const validStudentProfiles = studentProfiles.filter(profile => profile !== null);

            if (validStudentProfiles.length === 0) {
                logger.info(`No student profiles found for Department ${departmentId}, skipping test activity creation.`);
                return;
            }

            // Create activity for each student profile in the department
            // Use USER actor type since creator is faculty (not student)
            const activityPromises = validStudentProfiles.map(studentProfile => 
                this.activityRepository.createActivity({
                    recipientId: studentProfile!.id, // Student profile ID
                    actorId: creatorId,              // User ID (faculty)
                    actorType: ActorType.USER,       // Actor is a user, not student profile
                    type: ActivityType.NEW_TEST,
                    testId: testId
                })
            );

            await Promise.all(activityPromises);
            
            logger.info(
                `Test creation activity created for ${validStudentProfiles.length} students in Department ${departmentId}`
            );

        } catch (error) {
            logger.error('Error creating test activity:', error);
        }
    }

    /**
     * Create activity when a parent requests approval from a student
     */
    async createParentApprovalActivity(
        parentId: string,
        studentId: string,
        parentLinkId: string
    ): Promise<void> {
        try {
            // Get student profile ID from user ID
            const studentProfile = await this.studentProfileRepository.findByUserId(studentId);
            if (!studentProfile) {
                logger.warn(`Student profile not found for user ${studentId}, skipping parent approval activity creation.`);
                return;
            }

            // Create activity for the student to notify them of parent approval request
            // Use USER actor type since parent is not a student
            await this.activityRepository.createActivity({
                recipientId: studentProfile.id,    // Student profile ID who needs to approve
                actorId: parentId,                 // User ID (parent)
                actorType: ActorType.USER,         // Actor is a user, not student profile
                type: ActivityType.PARENT_APPROVAL_REQUEST,
                parentLinkId: parentLinkId
            });
            
            logger.info(
                `Parent approval request activity created for student ${studentId} from parent ${parentId}`
            );

        } catch (error) {
            logger.error('Error creating parent approval activity:', error);
        }
    }
}
