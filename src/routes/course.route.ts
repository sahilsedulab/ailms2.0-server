import { Router } from 'express';
import { authenticate, checkRole } from '../middlewares/rbac';
import * as Keycloak from 'keycloak-connect';
import { CourseController } from '../controllers/CourseController';
import { uploadSyllabusPdf } from '../config/multer.config';
import { uploadErrorHandler } from '../middlewares/uploadErrorHandler';

export function createCourseRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new CourseController();

    // Create course (HOD, College Admin, University Admin, Super Admin)
    router.post('/', 
        checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']),
        uploadSyllabusPdf,
        uploadErrorHandler,
        controller.createCourse.bind(controller)
    );

    // Get courses by department (All authenticated users)
    router.get('/department/:departmentId', 
        authenticate(keycloak), 
        controller.getCoursesByDepartment.bind(controller)
    );

    // Get courses by department (Public - for registration)
    router.get('/public/department/:departmentId', 
        controller.getCoursesByDepartment.bind(controller)
    );

    // Get subjects by course ID (All authenticated users) - MUST be before /:id route
    router.get('/:courseId/subjects', 
        authenticate(keycloak), 
        controller.getSubjectsByCourse.bind(controller)
    );

    // Get course by ID (All authenticated users)
    router.get('/:id', 
        authenticate(keycloak), 
        controller.getCourseById.bind(controller)
    );

    // Update course (HOD, College Admin, University Admin, Super Admin)
    router.put('/:id', 
        checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']),
        uploadSyllabusPdf,
        uploadErrorHandler,
        controller.updateCourse.bind(controller)
    );

    // Delete course (HOD, College Admin, University Admin, Super Admin)
    router.delete('/:id', 
        checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']),
        controller.deleteCourse.bind(controller)
    );

    // Deactivate course (HOD, College Admin, University Admin, Super Admin)
    router.patch('/:id/deactivate', 
        checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']),
        controller.deactivateCourse.bind(controller)
    );

    // Activate course (HOD, College Admin, University Admin, Super Admin)
    router.patch('/:id/activate', 
        checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']),
        controller.activateCourse.bind(controller)
    );

    return router;
}
