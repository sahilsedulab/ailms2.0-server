import { trackAITokenUsage, TokenUsageData } from '../services/AITokenTrackingService';
import { UserType } from '../entities/AiTokenUsage';
import logger from './logger';

/**
 * Utility function to easily track AI token usage from anywhere in the application
 * This is a convenience wrapper around the main trackAITokenUsage function
 */
export async function trackTokens(
  userId: string,
  userType: 'STUDENT' | 'FACULTY',
  feature: string,
  tokensUsed: number
): Promise<void> {
  logger.info('[Token Tracking Utility] Tracking tokens', {
    userId,
    userType,
    feature,
    tokensUsed
  });

  // Additional validation logging
  if (!userId) {
    logger.error('[Token Tracking Utility] Missing userId', { userId, userType, feature, tokensUsed });
    return;
  }

  // CRITICAL: Validate token count to prevent database errors
  if (!tokensUsed || typeof tokensUsed !== 'number' || !isFinite(tokensUsed) || tokensUsed <= 0) {
    logger.warn('[Token Tracking Utility] Invalid token count (NaN, Infinity, or <= 0), skipping tracking', { 
      userId, 
      userType, 
      feature, 
      tokensUsed,
      type: typeof tokensUsed,
      isFinite: isFinite(tokensUsed),
      isNumber: typeof tokensUsed === 'number',
      stringValue: String(tokensUsed)
    });
    return;
  }

  // Additional debugging for large numbers that might cause issues
  if (tokensUsed > Number.MAX_SAFE_INTEGER) {
    logger.error('[Token Tracking Utility] Token count exceeds MAX_SAFE_INTEGER, this will cause database issues', {
      tokensUsed,
      maxSafeInteger: Number.MAX_SAFE_INTEGER,
      difference: tokensUsed - Number.MAX_SAFE_INTEGER
    });
    return;
  }

  // Ensure it's a safe integer for database storage
  const safeTokens = Math.floor(Math.abs(tokensUsed));
  
  if (safeTokens !== tokensUsed) {
    logger.warn('[Token Tracking Utility] Token count adjusted to safe integer', {
      original: tokensUsed,
      adjusted: safeTokens,
      userId,
      feature
    });
  }

  const data: TokenUsageData = {
    userId,
    userType: userType as UserType,
    feature,
    tokensUsed: safeTokens
  };

  await trackAITokenUsage(data);
}

/**
 * AI Feature identifiers - use these constants for consistency
 */
export const AI_FEATURES = {
  AI_DOUBT: 'AI Doubt Solver',
  AI_QUIZ: 'ai_quiz',
  AI_GAME: 'Ai Challenge Arena',
  STUDY_PLAN: 'AI Study Planner',
  TEST_GENERATION: 'AI Test Generation',
  VOICE_QUIZ: 'AI Voice Quiz',
  DOCUMENT_PROCESSING: 'document_processing',
  CHAT: 'DeepMind'
} as const;

export type AIFeature = typeof AI_FEATURES[keyof typeof AI_FEATURES];