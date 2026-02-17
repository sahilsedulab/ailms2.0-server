import { Router } from 'express';
import * as Keycloak from 'keycloak-connect';
import { OrganizationController } from '../controllers/OrganizationController';
import { authenticate, checkRole, attachUser } from '../middlewares/rbac';
import { uploadCollegeLogo, uploadUniversityLogo, handleLogoUploadError } from '../config/multer.config';

export function createOrganizationRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const orgController = new OrganizationController();

    // ==================== UNIVERSITY ROUTES ====================
    
    /**
     * @route   POST /api/organizations/universities
     * @desc    Create a new university
     * @access  Super Admin
     */
    router.post('/universities',
        checkRole(keycloak, 'super_admin'),
        attachUser,
        orgController.createUniversity.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/universities/without-admin
     * @desc    Get universities without admin (for college admin signup)
     * @access  Public (for signup)
     */
    router.get('/universities/without-admin',
        orgController.getUniversitiesWithoutAdmin.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/universities
     * @desc    Get all universities
     * @access  Public (for signup)
     */
    router.get('/universities',
        orgController.getUniversities.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/universities/:id
     * @desc    Get university by ID
     * @access  Public
     */
    router.get('/universities/:id',
        orgController.getUniversityById.bind(orgController)
    );

    // ==================== COLLEGE ROUTES ====================
    
    /**
     * @route   POST /api/organizations/colleges
     * @desc    Create a new college under a university
     * @access  University Admin
     */
    router.post('/colleges',
        checkRole(keycloak, 'university_admin'),
        attachUser,
        orgController.createCollege.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/colleges/without-admin
     * @desc    Get colleges without admin (for college admin signup)
     * @access  Public (for signup)
     */
    router.get('/colleges/without-admin',
        orgController.getCollegesWithoutAdmin.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/colleges
     * @desc    Get colleges (optionally filtered by ?universityId=...)
     * @access  Public (for signup)
     */
    router.get('/colleges',
        orgController.getColleges.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/colleges/:id
     * @desc    Get college by ID
     * @access  Public
     */
    router.get('/colleges/:id',
        orgController.getCollegeById.bind(orgController)
    );

    // ==================== DEPARTMENT ROUTES ====================
    
    /**
     * @route   POST /api/organizations/departments
     * @desc    Create a new department under a college
     * @access  College Admin
     */
    router.post('/departments',
        checkRole(keycloak, 'college_admin'),
        attachUser,
        orgController.createDepartment.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/departments
     * @desc    Get departments (optionally filtered by ?collegeId=... with optional pagination ?page=1&limit=10)
     * @access  Public (for signup)
     */
    router.get('/departments',
        orgController.getDepartments.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/departments/:departmentId/divisions
     * @desc    Get available divisions for a department
     * @access  HOD, Faculty
     */
    router.get('/departments/:departmentId/divisions',
        checkRole(keycloak, ['hod', 'faculty']),
        attachUser,
        orgController.getDivisionsByDepartment.bind(orgController)
    );

    // ==================== SUBJECT ROUTES ====================
    
    /**
     * @route   POST /api/organizations/subjects
     * @desc    Create a new subject under a department
     * @access  HOD
     */
    router.post('/subjects',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.createSubject.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/subjects
     * @desc    Get subjects (filtered by ?departmentId=...)
     * @access  Public (for signup)
     */
    router.get('/subjects',
        orgController.getSubjects.bind(orgController)
    );

    // ==================== ALLOCATION & DASHBOARD ROUTES ====================

    /**
     * @route   POST /api/organizations/subjects/allocate
     * @desc    Allocate subjects to a faculty (Overwrite)
     * @access  HOD
     */
    router.post('/subjects/allocate',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.allocateSubjectsToFaculty.bind(orgController)
    );

    /**
     * @route   POST /api/organizations/subjects/add
     * @desc    Add subjects to a faculty (Append)
     * @access  HOD
     */
    router.post('/subjects/add',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.addSubjectsToFaculty.bind(orgController)
    );

    /**
     * @route   POST /api/organizations/subjects/remove
     * @desc    Remove specific subjects from a faculty
     * @access  HOD
     */
    router.post('/subjects/remove',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.removeSubjectsFromFaculty.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/faculty/dashboard
     * @desc    Get complete faculty dashboard stats
     * @access  Faculty, HOD
     */
    router.get('/faculty/dashboard',
        checkRole(keycloak, ['faculty', 'hod']),
        attachUser,
        orgController.getFacultyDashboard.bind(orgController)
    );

    // ==================== SUBJECT REQUEST ROUTES ====================

    /**
     * @route   POST /api/organizations/subjects/request
     * @desc    Faculty requests to teach a subject
     * @access  Faculty, HOD
     */
    router.post('/subjects/request',
        checkRole(keycloak, ['faculty', 'hod']),
        attachUser,
        orgController.requestSubjects.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/subjects/requests/pending
     * @desc    Get pending requests (for HOD to approve)
     * @access  HOD
     */
    router.get('/subjects/requests/pending',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.getPendingSubjectRequests.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/subjects/requests/my-requests
     * @desc    Get my own requests status
     * @access  Faculty, HOD
     */
    router.get('/subjects/requests/my-requests',
        checkRole(keycloak, ['faculty', 'hod']),
        attachUser,
        orgController.getMySubjectRequests.bind(orgController)
    );

    /**
     * @route   POST /api/organizations/subjects/requests/:requestId/approve
     * @desc    Approve a subject request
     * @access  HOD
     */
    router.post('/subjects/requests/:requestId/approve',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.approveSubjectRequest.bind(orgController)
    );

    /**
     * @route   POST /api/organizations/subjects/requests/:requestId/reject
     * @desc    Reject a subject request
     * @access  HOD
     */
    router.post('/subjects/requests/:requestId/reject',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.rejectSubjectRequest.bind(orgController)
    );

    // ==================== CROSS-DEPARTMENT ROUTES ====================

    /**
     * @route   POST /api/organizations/subjects/allocate-cross-department
     * @desc    Allocate subjects to faculty from OTHER departments
     * @access  HOD
     */
    router.post('/subjects/allocate-cross-department',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.allocateCrossDepartmentSubjects.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/cross-department-faculty
     * @desc    Get external faculty teaching my department's subjects
     * @access  HOD
     */
    router.get('/cross-department-faculty',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.getCrossDepartmentFaculty.bind(orgController)
    );

    // ==================== QUERY ROUTES ====================

    /**
     * @route   GET /api/organizations/my-faculty-subjects
     * @desc    Get current user's assigned subjects from faculty_subjects table
     * @access  Faculty, HOD
     */
    router.get('/my-faculty-subjects',
        authenticate(keycloak),
        checkRole(keycloak, ['faculty', 'hod']),
        attachUser,
        orgController.getMyFacultySubjects.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/faculty/:facultyId/subjects
     * @desc    Get subjects for a specific faculty
     * @access  HOD, Faculty
     */
    router.get('/faculty/:facultyId/subjects',
        checkRole(keycloak, ['hod', 'faculty']),
        attachUser,
        orgController.getFacultySubjects.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/faculty-subjects
     * @desc    Get ALL faculty and their subjects for the current department
     * @access  HOD
     */
    router.get('/faculty-subjects',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.getAllFacultySubjects.bind(orgController)
    );

    /**
     * @route   GET /api/organizations/subjects/:subjectId/faculty
     * @desc    Get all faculty teaching a specific subject
     * @access  HOD
     */
    router.get('/subjects/:subjectId/faculty',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.getSubjectFaculty.bind(orgController)
    );

    // ==================== ACTIVATION/DEACTIVATION ROUTES ====================
    
    router.post('/universities/:id/toggle-status',
        checkRole(keycloak, 'super_admin'),
        attachUser,
        orgController.toggleUniversityStatus.bind(orgController)
    );

    router.post('/colleges/:id/toggle-status',
        checkRole(keycloak, 'university_admin'),
        attachUser,
        orgController.toggleCollegeStatus.bind(orgController)
    );

    router.post('/departments/:id/toggle-status',
        checkRole(keycloak, 'college_admin'),
        attachUser,
        orgController.toggleDepartmentStatus.bind(orgController)
    );

    router.post('/subjects/:id/toggle-status',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.toggleSubjectStatus.bind(orgController)
    );

    /**
     * @route   PUT /api/organizations/subjects/:id
     * @desc    Update subject details
     * @access  HOD
     */
    router.put('/subjects/:id',
        checkRole(keycloak, 'hod'),
        attachUser,
        orgController.updateSubject.bind(orgController)
    );

    /**
     * @route   PUT /api/organizations/universities/:id/logo
     * @desc    Update university logo
     * @access  University Admin
     */
    router.put('/universities/:id/logo',
        checkRole(keycloak, 'university_admin'),
        attachUser,
        uploadUniversityLogo,
        handleLogoUploadError,
        orgController.updateUniversityLogo.bind(orgController)
    );

    /**
     * @route   PUT /api/organizations/colleges/:id/logo
     * @desc    Update college logo
     * @access  College Admin
     */
    router.put('/colleges/:id/logo',
        checkRole(keycloak, 'college_admin'),
        attachUser,
        uploadCollegeLogo,
        handleLogoUploadError,
        orgController.updateCollegeLogo.bind(orgController)
    );

    return router;
}