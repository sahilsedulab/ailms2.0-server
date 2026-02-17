import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { AssignmentSubmissionController } from '../controllers/AssignmentSubmissionController';
import { attachUser, authenticate, checkRole } from '../middlewares/rbac';
import { uploadAssignmentSubmission } from '../config/multer.config';

export function createAssignmentSubmissionRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new AssignmentSubmissionController();

    /**
     * @route   POST /api/assignment-submissions/submit
     * @desc    Student submits an assignment
     * @access  Students only
     */
    router.post('/submit', 
        checkRole(keycloak, ['student']),
        attachUser,
        uploadAssignmentSubmission,
        controller.submitAssignment
    );

    /**
     * @route   PUT /api/assignment-submissions/:id/resubmit
     * @desc    Student resubmits an assignment (before grading)
     * @access  Students only (own submissions)
     */
    router.put('/:id/resubmit', 
        checkRole(keycloak, ['student']),
        attachUser,
        uploadAssignmentSubmission,
        controller.resubmitAssignment
    );

    /**
     * @route   GET /api/assignment-submissions/my-submissions
     * @desc    Get student's own submissions
     * @access  Students
     */
    router.get('/my-submissions', 
        checkRole(keycloak, ['student']),
        attachUser,
        controller.getMySubmissions
    );

    /**
     * @route   GET /api/assignment-submissions/assignment/:assignmentId
     * @desc    Get all submissions for an assignment
     * @access  Faculty, HOD, Admins
     */
    router.get('/assignment/:assignmentId', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']),
        attachUser,
        controller.getAssignmentSubmissions
    );

    /**
     * @route   POST /api/assignment-submissions/:id/grade
     * @desc    Grade a submission
     * @access  Faculty, HOD, Admins
     */
    router.post('/:id/grade', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']),
        attachUser,
        controller.gradeSubmission
    );

    /**
     * @route   DELETE /api/assignment-submissions/:id
     * @desc    Delete a submission
     * @access  Student (own ungraded), Faculty, HOD, Admins
     */
    router.delete('/:id', 
        authenticate(keycloak),
        attachUser,
        controller.deleteSubmission
    );

    return router;
}
