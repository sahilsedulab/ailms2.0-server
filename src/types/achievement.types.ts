export enum AchievementTrigger {
  // Post-related achievements (content creation only)
  POST_CREATED = "POST_CREATED",
  POST_LIKE_RECEIVED = "POST_LIKE_RECEIVED",
  POST_COMMENT_RECEIVED = "POST_COMMENT_RECEIVED",
  
  // Story-related achievements (content creation only)
  STORY_CREATED = "STORY_CREATED",
  STORY_VIEW_RECEIVED = "STORY_VIEW_RECEIVED",
  STORY_LIKE_RECEIVED = "STORY_LIKE_RECEIVED",
  
  // Challenge-related achievements (content creation and participation)
  CHALLENGE_CREATED = "CHALLENGE_CREATED",
  CHALLENGE_ACCEPTED = "CHALLENGE_ACCEPTED",
  CHALLENGE_WON = "CHALLENGE_WON",
  
  // Game-related achievements (content creation and completion)
  GAME_CREATED = "GAME_CREATED",
  GAME_COMPLETED = "GAME_COMPLETED",
  CHAPTER_COMPLETED = "CHAPTER_COMPLETED",
  BOSS_DEFEATED = "BOSS_DEFEATED"
}

export enum AchievementConditionType {
  COUNT = "COUNT",                    // Reach X number of actions
  FIRST_TIME = "FIRST_TIME"          // First time doing something
}

export interface AchievementEventData {
  userId: string;
  userType: string;
  trigger: AchievementTrigger;
  metadata?: {
    [key: string]: any;
  };
  timestamp?: Date;
}

export interface AchievementMeta {
  [key: string]: any;
}