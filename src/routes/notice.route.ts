import { Router } from 'express';
import { authenticate, checkRole } from '../middlewares/rbac';
import * as Keycloak from 'keycloak-connect';
import { NoticeController } from '../controllers/NoticeController';

export function createNoticeRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new NoticeController();

    // Only HOD, College Admin, University Admin, and Super Admin can create notices
    router.post('/create-notice', 
        checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']), 
        controller.createNotice.bind(controller)
    );

    // All authenticated users can view notices (filtered by department/audience)
    router.get('/get-notice', 
        authenticate(keycloak), 
        controller.getNotices.bind(controller)
    );

    // All authenticated users can view notices (filtered by department/audience)
    router.get('/get-all-notice', 
        authenticate(keycloak), 
        controller.getHodAllNotices.bind(controller)
    );

    router.get('/get-all-notice-faculty', 
        authenticate(keycloak), 
        controller.getFacultyNotices.bind(controller)
    );

    router.get('/get-all-notice-student', 
        authenticate(keycloak), 
        controller.getStudentNotices.bind(controller)
    );

    return router;
}

