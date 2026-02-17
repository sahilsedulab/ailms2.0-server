import { Router } from "express";
import * as Keycloak from "keycloak-connect";
import { VivaController } from "../controllers/VivaController";
import { authenticate } from "../middlewares/rbac";

export function createVivaRoutes(keycloak: Keycloak.Keycloak): Router {
  const router = Router();
  const controller = new VivaController();

  /**
   * FACULTY – create viva & auto join
   */
  router.post( "/create-viva", authenticate(keycloak), controller.createViva.bind(controller));

  /**
   * STUDENT – get active viva sessions
   */
  router.get("/student/viva", authenticate(keycloak), controller.getStudentViva.bind(controller));

  /**
   * FACULTY / STUDENT – join viva
   */
  router.get( "/join/:id", authenticate(keycloak), controller.joinViva.bind(controller));

  /**
   * FACULTY – end viva
   */
  router.post( "/end/:id", authenticate(keycloak), controller.endViva.bind(controller));

  /**
   * FACULTY – create Schedule
   */
  router.post( "/create-schedule", authenticate(keycloak), controller.createScheduleForVivaStudent.bind(controller));
  router.get( "/get-schedule-for-faculty", authenticate(keycloak), controller.getVivaScheduleForFaculty.bind(controller));
  router.get( "/get-schedule-for-student", authenticate(keycloak), controller.getVivaScheduleForStudent.bind(controller));
  router.get( "/get-schedule-history-faculty", authenticate(keycloak), controller.getVivaHistoryForFaculty.bind(controller));
  router.get( "/get-schedule-ongoing-faculty", authenticate(keycloak), controller.getOngoingVivaForFaculty.bind(controller));

  return router;
}
