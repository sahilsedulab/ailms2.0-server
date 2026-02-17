import { Router } from "express";
import * as Keycloak from "keycloak-connect";
import { authenticate, checkRole } from "../middlewares/rbac";
import { LectureController } from "../controllers/LectureController";
import { OnlineLectureController } from "../controllers/OnlineLectureController";

export function createLectureRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new LectureController();
    const onlineLectureController = new OnlineLectureController();

    // Only HOD and Faculty can create lectures
    router.post("/create-lecture",
        checkRole(keycloak, ['hod', 'faculty']),
        controller.createLecture.bind(controller)
    );

    // Only creator, HOD, or higher can delete lectures (checked in controller)
    router.delete("/delete-lecture/:lectureId",
        authenticate(keycloak),
        controller.deleteLecture.bind(controller)
    );

    // Only creator, HOD, or higher can edit lectures (checked in controller)
    router.put("/edit-lecture/:lectureId",
        authenticate(keycloak),
        controller.editLecture.bind(controller)
    );

    // Only HOD can access HOD-specific lecture view
    router.get("/get-lecture-hod",
        checkRole(keycloak, 'hod'),
        controller.getLecturesForHod.bind(controller)
    );

    // Only Faculty can access Faculty-specific lecture view
    router.get("/get-lecture-faculty",
        checkRole(keycloak, ['faculty', 'hod']),
        controller.getLecturesForFaculty.bind(controller)
    );

    // Only Students can access Student-specific lecture view
    router.get("/get-lecture-student",
        checkRole(keycloak, 'student'),
        controller.getLecturesForStudent.bind(controller)
    );

    // Only Faculty can make a lecture online
   router.post(
  "/make-online-lecture",
  checkRole(keycloak, ['faculty', 'hod']), // ✅ correct
  onlineLectureController.makeOnlineLecture.bind(onlineLectureController)
);


    // Only Students can view their online lectures
    router.get("/get-online-lectures-student",
        checkRole(keycloak, 'student'),
        onlineLectureController.getOnlineLecturesForStudent.bind(onlineLectureController)
    );

    // Only Students can join an online lecture
    router.get("/join-online-lecture/:onlineLectureId",
        checkRole(keycloak, 'student'),
        onlineLectureController.joinOnlineLecture.bind(onlineLectureController)
    );

    //Only faculty can expired online lecture
    router.put("/make-expired-online-lecture/:onlineLectureId",
        checkRole(keycloak, 'faculty'),
        onlineLectureController.makeExpiredOnlineLecture.bind(onlineLectureController)
    );


    return router;
}
