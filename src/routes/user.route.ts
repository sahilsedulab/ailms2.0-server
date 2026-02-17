/**
 * User Management Routes
 * All routes with permission-based access control
 */

import { Router } from "express";
import { UserManagementController } from "../controllers/UserManagementController";
import {
  authenticate,
  checkCRUDPermission,
  checkActivationPermission,
} from "../middlewares/rbac";
import { CRUDAction, ActivationAction } from "../types/permissions.type";
import * as Keycloak from "keycloak-connect";
import { uploadExcel, uploadStudyMaterial } from "../config/multer.config";

export function createUserRoutes(keycloak: Keycloak.Keycloak): Router {
  const router = Router();
  const controller = new UserManagementController();

  // Profile routes (self-access)
  router.get(
    "/me",
    authenticate(keycloak),
    controller.getMyProfile.bind(controller),
  );
  router.put(
    "/me",
    authenticate(keycloak),
    controller.updateMyProfile.bind(controller),
  );

  // Parent-specific routes
  router.get(
    "/my-children",
    authenticate(keycloak),
    controller.getMyChildren.bind(controller),
  );

  // Get all users (filtered by permissions)
  router.get(
    "/",
    authenticate(keycloak),
    controller.getAllUsers.bind(controller),
  );

  // Get users by role
  router.get(
    "/role/:role",
    authenticate(keycloak),
    controller.getUsersByRole.bind(controller),
  );

  // Get specific user
  router.get(
    "/:userId",
    authenticate(keycloak),
    controller.getUserById.bind(controller),
  );

  // Update user (requires UPDATE permission)
  router.put(
    "/:userId",
    checkCRUDPermission(keycloak, CRUDAction.UPDATE),
    controller.updateUser.bind(controller),
  );

  // Delete user (requires DELETE permission - Super Admin only)
  router.delete(
    "/:userId",
    checkCRUDPermission(keycloak, CRUDAction.DELETE),
    controller.deleteUser.bind(controller),
  );

  // Activate user
  router.post(
    "/:userId/activate",
    checkActivationPermission(keycloak, ActivationAction.ACTIVATE),
    controller.activateUser.bind(controller),
  );

  // Deactivate user
  router.post(
    "/:userId/deactivate",
    checkActivationPermission(keycloak, ActivationAction.DEACTIVATE),
    controller.deactivateUser.bind(controller),
  );

  // Bulk upload users via Excel file
  router.post("/bulk-upload", authenticate(keycloak), uploadExcel, controller.roleBasedBulkUpload.bind(controller),);
  router.post("/bulk-upload-student", authenticate(keycloak), uploadExcel, controller.studentBasedBulkUpload.bind(controller),);
  router.post("/bulk-upload-update-student-dsy", authenticate(keycloak), uploadExcel, controller.studentUpdateDSYBulkUpload.bind(controller),);

  return router;
}
