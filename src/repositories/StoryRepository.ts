import { In, Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { Story } from "../entities/Story";
import { StorySeen } from "../entities/StorySeen";
export class StoryRepository {

    private repository: Repository<Story>;
    private storySeenRepository: Repository<StorySeen>;

    constructor() {
        this.repository = AppDataSource.getRepository(Story);
        this.storySeenRepository = AppDataSource.getRepository(StorySeen);
    }

    async create(data: Partial<Story>): Promise<Story> {
        const story = this.repository.create(data);
        return await this.repository.save(story);
    }

    async findById(id: string): Promise<Story | null> {
        return this.repository.findOne({
            where: { id }
        });
    }

    async deleteById(id: string): Promise<void> {
        await this.repository.delete(id);
    }

    async findStoriesByProfileIds(profileIds: string[]): Promise<Story[]> {
        if (!profileIds.length) return [];

        return this.repository.find({
            where: {
                studentProfileId: In(profileIds),
            },
            order: {
                createdAt: "DESC",
            },
        });
    }

    // ✅ Check already seen
    async findStorySeen(storyId: string, viewerProfileId: string): Promise<StorySeen | null> {
        return this.storySeenRepository.findOne({
            where: {
                storyId,
                viewerProfileId,
            },
        });
    }

    // ✅ Mark story as seen
    async markStoryAsSeen(storyId: string, viewerProfileId: string): Promise<StorySeen> {
        const seen = this.storySeenRepository.create({
            storyId,
            viewerProfileId,
        });
        return await this.storySeenRepository.save(seen);
    }

    // ✅ Get viewers of a story (owner side)
    async getStoryViewers(storyId: string): Promise<StorySeen[]> {
        return this.storySeenRepository.find({
            where: { storyId },
            relations: ["viewer"],
            select: {
                id: true,
                storyId: true,
                viewerProfileId: true,
                seenAt: true,
                viewer: {
                    id: true,
                    username: true,
                    profilePicture: true,
                },
            },
            order: { seenAt: "DESC" },
        });
    }

    // ✅ Count story views
    async countStoryViews(storyId: string): Promise<number> {
        return this.storySeenRepository.count({
            where: { storyId },
        });
    }

    // ✅ Get all seen story IDs for a viewer (for getAllStory)
    async findSeenStoryIdsByViewer(viewerProfileId: string): Promise<string[]> {
        const records = await this.storySeenRepository.find({
            where: { viewerProfileId },
            select: ["storyId"],
        });

        return records.map(r => r.storyId);
    }

    async findMyActiveStories(profileId: string): Promise<Story[]> {
        return this.repository
            .createQueryBuilder("story")
            .where("story.studentProfileId = :profileId", { profileId })
            .andWhere("story.expiresAt > NOW()")
            .orderBy("story.createdAt", "DESC")
            .getMany();
    }

    async incrementLikesCount(storyId: string): Promise<void> {
        await this.repository.increment({ id: storyId }, 'likesCount', 1);
    }

    async decrementLikesCount(storyId: string): Promise<void> {
        await this.repository.decrement({ id: storyId }, 'likesCount', 1);
    }

    async getUserStoryCount(userId: string): Promise<number> {
        return await this.repository.count({
            where: { studentProfileId: userId }
        });
    }

    async getUserReceivedViewsCount(userId: string): Promise<number> {
        // Count total views received across all user's stories
        return await this.storySeenRepository
            .createQueryBuilder('storySeen')
            .innerJoin('storySeen.story', 'story')
            .where('story.studentProfileId = :userId', { userId })
            .getCount();
    }

    async getUserReceivedStoryLikesCount(userId: string): Promise<number> {
        // Count total likes received across all user's stories
        const result = await this.repository
            .createQueryBuilder('story')
            .select('SUM(story.likesCount)', 'totalLikes')
            .where('story.studentProfileId = :userId', { userId })
            .getRawOne();
        
        return parseInt(result.totalLikes) || 0;
    }

    async getStoryViewCount(storyId: string): Promise<number> {
        return await this.countStoryViews(storyId);
    }

    async getStoryEngagementCount(storyId: string): Promise<number> {
        // Get views + likes for a specific story
        const views = await this.countStoryViews(storyId);
        const story = await this.findById(storyId);
        const likes = story?.likesCount || 0;
        return views + likes;
    }
}

export default new StoryRepository();
