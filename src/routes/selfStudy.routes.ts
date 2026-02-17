import { Router } from "express";
import * as KeycloakModule from 'keycloak-connect';
import SelfStudyController from "../controllers/SelfStudyController";
import { uploadStudentNote } from "../config/multer.config";
import { authenticate, attachUser } from "../middlewares/rbac";

type KeycloakInstance = KeycloakModule.Keycloak;

export const createSelfStudyRoutes = (keycloak: KeycloakInstance): Router => {
  const router = Router();

  // Upload a note
  router.post("/upload", ...authenticate(keycloak), attachUser, uploadStudentNote, SelfStudyController.uploadNote);


  // Process OCR on a note
  router.post("/:noteId/process-ocr", ...authenticate(keycloak), attachUser, SelfStudyController.processOcr);

  // Get all notes for current student
  router.get("/my-notes", ...authenticate(keycloak), attachUser, SelfStudyController.getMyNotes);

  // Get a single note by ID
  router.get("/:noteId", ...authenticate(keycloak), attachUser, SelfStudyController.getNoteById);

  // Update extracted text
  router.put("/:noteId/text", ...authenticate(keycloak), attachUser, SelfStudyController.updateExtractedText);

  // Delete a note
  router.delete("/:noteId", ...authenticate(keycloak), attachUser, SelfStudyController.deleteNote);

  // Get original file (view uploaded image/PDF)
  router.get("/:noteId/file", ...authenticate(keycloak), attachUser, SelfStudyController.getFile);

  return router;
};
