import { Request, Response } from "express";
import { UserRepository } from "../repositories/UserRepository";
import { StoryRepository } from "../repositories/StoryRepository";
import { LikeRepository } from "../repositories/LikeRepository";
import { ActivityService } from "../services/ActivityService";
import AchievementTriggers from '../utils/achievementTriggers';
import { getRelativeFilePath } from "../utils/uploadPaths";
import logger from "../utils/logger";
import { StudentProfileRepository } from "../repositories/StudentProfileRepository";
import { FollowRepository } from "../repositories/FollowRepository";
import { LikeableType } from "../entities/Like";
import { param } from "../utils/param";

const userRepository = new UserRepository();
const followRepository = new FollowRepository();
const storyRepository = new StoryRepository();
const studentProfileRepository = new StudentProfileRepository();
const likeRepository = new LikeRepository();
const activityService = new ActivityService();

export class StoryController {

  public async createStory(req: Request, res: Response): Promise<Response> {
    try {
      const { profileId } = req.body;
      const file = req.file;

      if (!profileId) {
        return res.status(400).json({ message: "User ID is required" });
      }

      if (!file) {
        return res.status(400).json({ message: "Story media is required" });
      }

      const userProfile = await studentProfileRepository.findById(profileId);
      
      if (!userProfile) {
        return res.status(404).json({ message: "User Profile not found" });
      }

      const mediaType: "image" | "video" = file.mimetype.startsWith("image") ? "image" : "video";

      const mediaUrl = getRelativeFilePath('story-media', file.filename);

      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      const story = await storyRepository.create({ studentProfileId: userProfile.id, mediaUrl, mediaType, expiresAt });

      // Trigger achievement for story creation
      try {
        const user = await userRepository.findById(userProfile.userId);
        if (user) {
          await AchievementTriggers.triggerStoryCreated(user.id, story.id, {
            mediaType,
            hasText: false // Stories don't have text in this implementation
          });
        }
        
        logger.info('Story creation achievement trigger completed', {
          userId: user?.id,
          storyId: story.id,
          profileId: userProfile.id
        });
      } catch (achievementError) {
        // Log achievement error but don't fail the story creation
        logger.error('Error triggering story creation achievement:', {
          error: achievementError instanceof Error ? achievementError.message : achievementError,
          storyId: story.id,
          profileId: userProfile.id
        });
      }

      return res.status(201).json({ message: "Story created successfully", data: story });

    } catch (error) {
      logger.error("Error creating story", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async deleteStory(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);

      if (!id) {
        return res.status(400).json({ message: "Story ID and User ID are required" });
      }

      const story = await storyRepository.findById(id);

      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      if (story.id !== id) {
        return res.status(403).json({ message: "You are not allowed to delete this story" });
      }

      await storyRepository.deleteById(id);

      return res.status(200).json({ message: "Story deleted successfully" });

    } catch (error) {
      logger.error("Error deleting story", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async getAllStory(req: Request, res: Response): Promise<Response> {
    try {
      const profileId = param(req.params.profileId);

      if (!profileId) {
        return res.status(400).json({ message: "profile ID is required" });
      }

      const following = await followRepository.getWhomIFollow(profileId);

      const followingIds = following.map(f => f.followingId);
      
      const stories = await storyRepository.findStoriesByProfileIds(followingIds);

      const seenStoryIds =
        await storyRepository.findSeenStoryIdsByViewer(profileId);

      const finalStories = stories.map(story => ({
        ...story,
        isSeen: seenStoryIds.includes(story.id),
      }));

      return res.status(200).json({
        message: "Stories retrieved successfully",
        count: stories.length,
        data: finalStories,
      });

    } catch (error) {
      logger.error("Error retrieving stories", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async markStoryAsSeen(req: Request, res: Response): Promise<Response> {
    try {
      const { storyId, viewerProfileId } = req.body;

      if (!storyId || !viewerProfileId) {
        return res.status(400).json({ message: "storyId and viewerProfileId are required" });
      }

      // 1️⃣ Check story exists
      const story = await storyRepository.findById(storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      // 2️⃣ Check viewer exists
      const viewer = await studentProfileRepository.findById(viewerProfileId);
      if (!viewer) {
        return res.status(404).json({ message: "Viewer profile not found" });
      }

      // 3️⃣ Check already seen
      const alreadySeen = await storyRepository.findStorySeen( storyId, viewerProfileId );

      if (alreadySeen) {
        return res.status(200).json({ message: "Story already marked as seen", });
      }

      // 4️⃣ Mark as seen
      await storyRepository.markStoryAsSeen( storyId, viewerProfileId );

      // Trigger achievement for story view received
      try {
        const storyAuthorProfile = await studentProfileRepository.findById(story.studentProfileId);
        const storyAuthorUser = storyAuthorProfile ? await userRepository.findById(storyAuthorProfile.userId) : null;
        const viewerUser = await userRepository.findById(viewer.userId);
        
        if (storyAuthorUser && viewerUser) {
          await AchievementTriggers.triggerStoryViewReceived(storyAuthorUser.id, storyId, viewerUser.id);
        }
        
        logger.info('Story view achievement trigger completed', {
          viewerId: viewerUser?.id,
          storyId,
          storyAuthorId: storyAuthorUser?.id
        });
      } catch (achievementError) {
        // Log achievement error but don't fail the view action
        logger.error('Error triggering story view achievement:', {
          error: achievementError instanceof Error ? achievementError.message : achievementError,
          storyId,
          viewerProfileId
        });
      }

      return res.status(201).json({ message: "Story marked as seen successfully" });

    } catch (error) {
      logger.error("Error marking story as seen", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async storySeenPeoples(req: Request, res: Response): Promise<Response> {
    try {
      const storyId = param(req.params.storyId);
      const { profileId } = req.query;

      if (!storyId || !profileId) {
        return res.status(400).json({
          message: "storyId and profileId are required",
        });
      }

      // 1️⃣ Story exist karti hai ya nahi
      const story = await storyRepository.findById(storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      // 2️⃣ Owner validation (sirf apni story ke viewers dekh sakta hai)
      if (story.studentProfileId !== profileId) {
        return res.status(403).json({
          message: "You are not allowed to view viewers of this story",
        });
      }

      // 3️⃣ StorySeen table se viewers lao
      const viewers = await storyRepository.getStoryViewers(storyId);

      return res.status(200).json({
        message: "Story viewers retrieved successfully",
        storyId,
        totalViews: viewers.length,
        data: viewers,
      });

    } catch (error) {
      logger.error("Error fetching story viewers", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async getMyOwnStories(req: Request, res: Response): Promise<Response> {
    try {
      const profileId = param(req.params.profileId);

      if (!profileId) {
        return res.status(400).json({
          message: "profileId is required",
        });
      }

      // 1️⃣ Profile exists check
      const profile = await studentProfileRepository.findById(profileId);
      if (!profile) {
        return res.status(404).json({
          message: "Profile not found",
        });
      }

      // 2️⃣ Apni stories lao (only active)
      const stories = await storyRepository.findMyActiveStories(profileId);

      return res.status(200).json({
        message: "My stories retrieved successfully",
        count: stories.length,
        data: stories,
      });

    } catch (error) {
      logger.error("Error retrieving my stories", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async likeStory(req: Request, res: Response): Promise<Response> {
    try {
      const { storyId, profileId } = req.body;

      if (!storyId || !profileId) {
        return res.status(400).json({
          message: "storyId and profileId are required",
        });
      }

      // Check if story exists
      const story = await storyRepository.findById(storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      // Check if user profile exists
      const profile = await studentProfileRepository.findById(profileId);
      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }

      // Check if already liked
      const existingLike = await likeRepository.findLike(
        LikeableType.STORY,
        storyId,
        profileId
      );

      if (existingLike) {
        return res.status(400).json({ message: "Story already liked" });
      }

      // Create like
      await likeRepository.createLike({
        likeableType: LikeableType.STORY,
        likeableId: storyId,
        userId: profileId,
        storyId: storyId
      });

      // Increment likes count
      await storyRepository.incrementLikesCount(storyId);

      // Create activity notification
      await activityService.createStoryLikeActivity(
        storyId,
        story.studentProfileId,
        profileId
      );

      // Trigger achievement for story like received
      try {
        const storyAuthorProfile = await studentProfileRepository.findById(story.studentProfileId);
        const storyAuthorUser = storyAuthorProfile ? await userRepository.findById(storyAuthorProfile.userId) : null;
        const likerUser = await userRepository.findById(profile.userId);
        
        if (storyAuthorUser && likerUser) {
          await AchievementTriggers.triggerStoryLikeReceived(storyAuthorUser.id, storyId, likerUser.id);
        }
        
        logger.info('Story like achievement trigger completed', {
          likerId: likerUser?.id,
          storyId,
          storyAuthorId: storyAuthorUser?.id
        });
      } catch (achievementError) {
        // Log achievement error but don't fail the like action
        logger.error('Error triggering story like achievement:', {
          error: achievementError instanceof Error ? achievementError.message : achievementError,
          storyId,
          profileId
        });
      }

      return res.status(201).json({
        message: "Story liked successfully",
      });

    } catch (error) {
      logger.error("Error liking story", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async unlikeStory(req: Request, res: Response): Promise<Response> {
    try {
      const { storyId, profileId } = req.body;

      if (!storyId || !profileId) {
        return res.status(400).json({
          message: "storyId and profileId are required",
        });
      }

      // Check if story exists
      const story = await storyRepository.findById(storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      // Check if like exists
      const existingLike = await likeRepository.findLike(
        LikeableType.STORY,
        storyId,
        profileId
      );

      if (!existingLike) {
        return res.status(400).json({ message: "Story not liked yet" });
      }

      // Delete like
      await likeRepository.deleteLike(existingLike.id);

      // Decrement likes count
      await storyRepository.decrementLikesCount(storyId);

      return res.status(200).json({
        message: "Story unliked successfully",
      });

    } catch (error) {
      logger.error("Error unliking story", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async getStoryLikes(req: Request, res: Response): Promise<Response> {
    try {
      const storyId = param(req.params.storyId);
      const { page = 1, limit = 20 } = req.query;

      if (!storyId) {
        return res.status(400).json({
          message: "storyId is required",
        });
      }

      // Check if story exists
      const story = await storyRepository.findById(storyId);
      if (!story) {
        return res.status(404).json({ message: "Story not found" });
      }

      // Get likes
      const result = await likeRepository.getLikes(
        LikeableType.STORY,
        storyId,
        Number(page),
        Number(limit)
      );

      return res.status(200).json({
        message: "Story likes retrieved successfully",
        ...result,
      });

    } catch (error) {
      logger.error("Error getting story likes", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

}
