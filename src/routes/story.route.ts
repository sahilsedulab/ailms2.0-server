import { Router } from "express";
import * as Keycloak from "keycloak-connect";
import { StoryController } from "../controllers/StoryController";
import { authenticate } from "../middlewares/rbac";
import { uploadStoryMedia } from "../config/multer.config";

export function createStoryRoutes(keycloak: Keycloak.Keycloak): Router {
  const router = Router();
  const controller = new StoryController();

  router.post("/create-story", authenticate(keycloak), uploadStoryMedia, controller.createStory.bind(controller));

  router.post("/story-seen", authenticate(keycloak), controller.markStoryAsSeen.bind(controller));

  router.get("/get-all-story/:profileId", authenticate(keycloak), controller.getAllStory.bind(controller));

  router.get("/get-my-own-story/:profileId", authenticate(keycloak), controller.getMyOwnStories.bind(controller));

  router.get("/get-story-viewers/:storyId", authenticate(keycloak), controller.storySeenPeoples.bind(controller));

  router.delete("/delete-story/:id", authenticate(keycloak), controller.deleteStory.bind(controller) );

  router.post("/like-story", authenticate(keycloak), controller.likeStory.bind(controller));

  router.post("/unlike-story", authenticate(keycloak), controller.unlikeStory.bind(controller));

  router.get("/story-likes/:storyId", authenticate(keycloak), controller.getStoryLikes.bind(controller));

  return router;
}
