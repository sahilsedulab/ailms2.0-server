import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { AttendanceController } from '../controllers/AttendanceController';
import { attachUser, authenticate, checkRole } from '../middlewares/rbac';

export function createAttendanceRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();

    /**
     * @route   POST /api/attendance/mark
     * @desc    Mark attendance for a student (self-marking)
     * @access  Student
     */
    router.post('/mark', 
        checkRole(keycloak, 'student'), 
        attachUser,
        AttendanceController.markAttendance
    );

    /**
     * @route   PUT /api/attendance/:id
     * @desc    Update attendance status
     * @access  Student (own), Faculty, HOD, Admin
     */
    router.put('/:id', 
        authenticate(keycloak), 
        AttendanceController.updateAttendance
    );

    /**
     * @route   POST /api/attendance/:id/verify
     * @desc    Verify attendance by faculty
     * @access  Faculty, HOD, Admin
     */
    router.post('/:id/verify', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']), 
        attachUser,
        AttendanceController.verifyAttendance
    );

    /**
     * @route   GET /api/attendance/my-attendance
     * @desc    Get my attendance (for logged-in student)
     * @access  Student
     */
    router.get('/my-attendance', 
        checkRole(keycloak, 'student'), 
        attachUser,
        AttendanceController.getMyAttendance
    );

    /**
     * @route   GET /api/attendance/lecture/:lectureId
     * @desc    Get attendance for a lecture
     * @access  Faculty, HOD, Admin
     */
    router.get('/lecture/:lectureId', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']), 
        AttendanceController.getLectureAttendance
    );

    /**
     * @route   GET /api/attendance/student/:studentId
     * @desc    Get attendance for a student
     * @access  Student (own), Faculty, HOD, Admin
     */
    router.get('/student/:studentId', 
        authenticate(keycloak), 
        AttendanceController.getStudentAttendance
    );

    /**
     * @route   GET /api/attendance/stats/student/:studentId/subject/:subjectId
     * @desc    Get attendance statistics for a student in a subject
     * @access  Student (own), Faculty, HOD, Admin
     */
    router.get('/stats/student/:studentId/subject/:subjectId', 
        authenticate(keycloak), 
        AttendanceController.getStudentSubjectStats
    );

    /**
     * @route   GET /api/attendance/stats/lecture/:lectureId
     * @desc    Get attendance statistics for a lecture
     * @access  Faculty, HOD, Admin
     */
    router.get('/stats/lecture/:lectureId', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']), 
        AttendanceController.getLectureStats
    );

    /**
     * @route   DELETE /api/attendance/:id
     * @desc    Delete attendance record
     * @access  Faculty, HOD, Admin
     */
    router.delete('/:id', 
        checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']), 
        AttendanceController.deleteAttendance
    );

    /**
 * @route   GET /api/attendance/lecture/:lectureId/all
 * @desc    Get attendance for a lecture with ALL students
 * @access  Faculty, HOD, Admin
 */
router.get('/lecture/:lectureId/all', 
    checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']), 
    AttendanceController.getLectureAttendanceWithAllStudents
);

/**
 * @route   GET /api/attendance/summary
 * @desc    Get attendance summary for logged-in student
 * @access  Student
 */
router.get(
    '/summary',
    checkRole(keycloak, 'student'),
    attachUser,
    AttendanceController.getAttendanceSummary
);


/**
 * @route   POST /api/attendance/mark/faculty
 * @desc    Mark attendance for faculty (for a lecture)
 * @access  Faculty
 */
router.post(
    '/mark/faculty',
    checkRole(keycloak, ['faculty', 'hod', 'college_admin', 'university_admin', 'super_admin']),
    attachUser,
    AttendanceController.markFacultyAttendance
);

/**
 * @route   GET /api/attendance/hod/summary
 * @desc    Get HOD attendance summary (Faculty and Student)
 * @access  HOD, Admin
 */
router.get(
    '/hod/summary',
    checkRole(keycloak, ['hod', 'college_admin', 'university_admin', 'super_admin']),
    attachUser,
    AttendanceController.getHODAttendanceSummary
);


    return router;
}
