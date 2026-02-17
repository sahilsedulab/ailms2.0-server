import { Router } from 'express';
import * as KeycloakModule from 'keycloak-connect';
import { AuthController } from '../controllers/AuthController';
import { authenticate, checkRole, checkApprovalPermission } from '../middlewares/rbac';
import { ApprovalAction } from '../types/permissions.type';

type KeycloakInstance = KeycloakModule.Keycloak;

const authController = new AuthController();

export default (keycloak: KeycloakInstance): Router => {
    const router = Router();

    // ==================== PUBLIC ROUTES ====================
    
    /**
     * POST /api/auth/login
     * Login and get JWT token
     */
    router.post('/login', authController.login.bind(authController));
    
    /**
     * POST /api/auth/signup/:role
     * Register a new user with specific role
     * Roles: super_admin, university_admin, college_admin, hod, faculty, student
     */
    router.post('/signup/:role', authController.signup);

    // ==================== PROTECTED ROUTES ====================
    
    /**
     * GET /api/auth/protected
     * Example protected route - requires any valid JWT token
     */
    router.get('/protected', 
        authenticate(keycloak), 
        authController.protectedExample
    );

    // ==================== APPROVAL MANAGEMENT ====================
    
    /**
     * GET /api/auth/approvals/pending
     * Get list of users pending approval based on current user's role
     * Accessible by: super_admin, university_admin, college_admin, hod
     */
    router.get('/approvals/pending',
        ...checkRole(keycloak, ['super_admin', 'university_admin', 'college_admin', 'hod']),
        authController.getPendingApprovals.bind(authController)
    );

    /**
     * POST /api/auth/approvals/approve/:userId
     * Approve a pending user registration
     * Uses permission-based middleware to check approval rights
     */
    router.post('/approvals/approve/:userId',
        ...checkApprovalPermission(keycloak, ApprovalAction.APPROVE),
        authController.approveUser.bind(authController)
    );

    /**
     * POST /api/auth/approvals/reject/:userId
     * Reject a pending user registration
     * Uses permission-based middleware to check approval rights
     */
    router.post('/approvals/reject/:userId',
        ...checkApprovalPermission(keycloak, ApprovalAction.REJECT),
        authController.rejectUser.bind(authController)
    );

    // ==================== PARENT MANAGEMENT ====================
    
    /**
     * POST /api/auth/parent/add-child
     * Parent adds a child (creates parent-child link)
     * Accessible by: parent
     */
    router.post('/parent/add-child',
        ...checkRole(keycloak, 'parent'),
        authController.addChild.bind(authController)
    );

    /**
     * GET /api/auth/parent/my-children
     * Parent views their children and link statuses
     * Accessible by: parent
     */
    router.get('/parent/my-children',
        ...checkRole(keycloak, 'parent'),
        authController.getMyChildrenLinks.bind(authController)
    );

    /**
     * DELETE /api/auth/parent/remove-child/:linkId
     * Parent removes a child link
     * Accessible by: parent
     */
    router.delete('/parent/remove-child/:linkId',
        ...checkRole(keycloak, 'parent'),
        authController.removeChild.bind(authController)
    );

    // ==================== HOD PARENT-LINK APPROVAL ====================
    
    /**
     * POST /api/auth/parent-links/approve/:linkId
     * HOD approves parent-child link
     * Accessible by: hod
     */
    router.post('/parent-links/approve/:linkId',
        ...checkRole(keycloak, 'hod'),
        authController.approveParentLinkByHod.bind(authController)
    );

    /**
     * POST /api/auth/parent-links/reject/:linkId
     * HOD rejects parent-child link
     * Accessible by: hod
     */
    router.post('/parent-links/reject/:linkId',
        ...checkRole(keycloak, 'hod'),
        authController.rejectParentLinkByHod.bind(authController)
    );

    // ==================== STUDENT PARENT-LINK APPROVAL ====================
    
    /**
     * GET /api/auth/parent-approvals/pending
     * Get pending parent link approvals for current student
     * Accessible by: student
     */
    router.get('/parent-approvals/pending',
        ...checkRole(keycloak, 'student'),
        authController.getPendingParentApprovals.bind(authController)
    );

    /**
     * GET /api/auth/parent-approvals/history
     * Get all parent link history for current student (pending, approved, rejected)
     * Accessible by: student
     */
    router.get('/parent-approvals/history',
        ...checkRole(keycloak, 'student'),
        authController.getParentApprovalHistory.bind(authController)
    );

    /**
     * POST /api/auth/parent-approvals/approve/:linkId
     * Student approves parent link
     * Accessible by: student
     */
    router.post('/parent-approvals/approve/:linkId',
        ...checkRole(keycloak, 'student'),
        authController.approveParentByStudent.bind(authController)
    );

    /**
     * POST /api/auth/parent-approvals/reject/:linkId
     * Student rejects parent link
     * Accessible by: student
     */
    router.post('/parent-approvals/reject/:linkId',
        ...checkRole(keycloak, 'student'),
        authController.rejectParentByStudent.bind(authController)
    );

    return router;
};
