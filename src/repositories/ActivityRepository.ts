import AppDataSource from '../ormconfig';
import { Activity, ActivityType, ActorType } from '../entities/Activity';
import { LessThan } from 'typeorm';

export class ActivityRepository {
    private repository = AppDataSource.getRepository(Activity);

    async createActivity(data: {
        recipientId: string;
        actorId: string;
        actorType?: ActorType;
        type: ActivityType;
        postId?: string;
        commentId?: string;
        replyId?: string;
        storyId?: string;
        secondaryActorId?: string;
        studyMaterialId?: string;
        challengeId?: string;
        noticeId?: string;
        testId?: string;
        parentLinkId?: string;
    }): Promise<Activity> {
        // Default to STUDENT actor type for backward compatibility
        const activityData = {
            ...data,
            actorType: data.actorType || ActorType.STUDENT
        };
        const activity = this.repository.create(activityData);
        return await this.repository.save(activity);
    }

    async getActivitiesByRecipient(
        recipientId: string,
        page: number = 1,
        limit: number = 20
    ): Promise<{ activities: Activity[]; total: number; page: number; totalPages: number }> {
        const skip = (page - 1) * limit;

        const [activities, total] = await this.repository.findAndCount({
            where: { recipientId },
            relations: ['recipient', 'recipient.user', 'post', 'comment', 'story', 'secondaryActor', 'secondaryActor.user'],
            order: { createdAt: 'DESC' },
            skip,
            take: limit
        });

        return {
            activities,
            total,
            page,
            totalPages: Math.ceil(total / limit)
        };
    }

    async getUnreadCount(recipientId: string): Promise<number> {
        return await this.repository.count({
            where: { recipientId, isRead: 0 }
        });
    }

    async markAsRead(activityId: string, recipientId: string): Promise<boolean> {
        const result = await this.repository.update(
            { id: activityId, recipientId },
            { isRead: 1 }
        );
        return result.affected ? result.affected > 0 : false;
    }

    async markAllAsRead(recipientId: string): Promise<boolean> {
        const result = await this.repository.update(
            { recipientId, isRead: 0 },
            { isRead: 1 }
        );
        return result.affected ? result.affected > 0 : false;
    }

    async deleteOldActivities(daysOld: number = 30): Promise<number> {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysOld);

        const result = await this.repository.delete({
            createdAt: LessThan(cutoffDate)
        });

        return result.affected || 0;
    }

    async deleteActivity(activityId: string, recipientId: string): Promise<boolean> {
        const result = await this.repository.delete({ id: activityId, recipientId });
        return result.affected ? result.affected > 0 : false;
    }

    // Check if activity already exists to avoid duplicates
    async activityExists(data: {
        recipientId: string;
        actorId: string;
        actorType?: ActorType;
        type: ActivityType;
        postId?: string;
        commentId?: string;
        replyId?: string;
        storyId?: string;
        studyMaterialId?: string;
        challengeId?: string;
        noticeId?: string;
        testId?: string;
        parentLinkId?: string;
        
    }): Promise<boolean> {
        const count = await this.repository.count({
            where: {
                recipientId: data.recipientId,
                actorId: data.actorId,
                actorType: data.actorType || ActorType.STUDENT,
                type: data.type,
                postId: data.postId,
                commentId: data.commentId,
                replyId: data.replyId,
                storyId: data.storyId,
                studyMaterialId: data.studyMaterialId,
                challengeId: data.challengeId,
                noticeId: data.noticeId,
                testId: data.testId,
                parentLinkId: data.parentLinkId
            }
        });
        return count > 0;
    }
}
