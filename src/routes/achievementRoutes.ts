import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import AchievementController from '../controllers/AchievementController';
import { authenticate, checkRole } from '../middlewares/rbac';
import { uploadAchievementIcon } from '../config/multer.config';

export function createAchievementRoutes(keycloak: Keycloak.Keycloak): Router {
  const router = Router();

  // Public routes (for viewing achievements)
  router.get('/', AchievementController.getAllAchievements);
  router.get('/:id', AchievementController.getAchievementById);

  // User routes (authenticated)
  router.get('/user/achievements', authenticate(keycloak), AchievementController.getUserAchievements);
  router.get('/user/achievements/stats', authenticate(keycloak), AchievementController.getUserAchievementStats);
  router.get('/user/progress', authenticate(keycloak), AchievementController.getUserAchievementProgress);

  // Admin routes (require admin permissions - super_admin, university_admin, or college_admin)
  router.post('/admin/achievements', ...checkRole(keycloak, ['super_admin', 'university_admin', 'college_admin']), uploadAchievementIcon, AchievementController.createAchievement);
  router.put('/admin/achievements/:id', ...checkRole(keycloak, ['super_admin', 'university_admin', 'college_admin']), uploadAchievementIcon, AchievementController.updateAchievement);
  router.patch('/admin/achievements/:id/toggle', ...checkRole(keycloak, ['super_admin', 'university_admin', 'college_admin']), AchievementController.toggleAchievementActive);
  router.delete('/admin/achievements/:id', ...checkRole(keycloak, ['super_admin', 'university_admin', 'college_admin']), AchievementController.deleteAchievement);
  router.get('/admin/achievements/stats', ...checkRole(keycloak, ['super_admin', 'university_admin', 'college_admin']), AchievementController.getAchievementStats);

  // Development/Testing routes (should be removed in production)
  router.post('/test/achievement-trigger', authenticate(keycloak), AchievementController.testAchievementTrigger);
  router.post('/test/chapter-completion', authenticate(keycloak), AchievementController.testChapterCompletionTrigger);
  router.get('/debug/user-achievements', authenticate(keycloak), AchievementController.debugUserAchievements);
  router.get('/debug/odyssey-repository', authenticate(keycloak), AchievementController.debugOdysseyRepository);
  router.get('/debug/chapter-completion', authenticate(keycloak), AchievementController.debugChapterCompletion);

  return router;
}