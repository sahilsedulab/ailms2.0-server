/**
 * User Management Controller
 * Handles all user CRUD operations with permission-based access control
 */

import { Request, Response } from 'express';
import { UserRepository } from '../repositories/UserRepository';
import { ParentChildLinkRepository } from '../repositories/ParentChildLinkRepository';
import { PermissionService } from '../services/PermissionService';
import { KeycloakAdminService } from '../services/KeycloakAdminService';
import { getUserFromToken } from '../middlewares/rbac';
import { UserRole, CRUDAction } from '../types/permissions.type';
import logger from '../utils/logger';
import { DepartmentRepository } from '../repositories/OrganizationRepository';
import AppDataSource from '../ormconfig';

const userRepository = new UserRepository();
const parentChildLinkRepository = new ParentChildLinkRepository();
const permissionService = new PermissionService();
const keycloakAdminService = new KeycloakAdminService();
const departmentRepository = new DepartmentRepository();

export class UserManagementController {

    /**
     * Get all users that the current user has permission to view
     * GET /api/users
     */
    public async getAllUsers(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const actor = await userRepository.findByKeycloakId(keycloakId);
            if (!actor) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Get roles that actor can view
            const viewableRoles = permissionService.getViewableRoles(actor.role as UserRole);

            // Build filters based on constraints
            let allUsers: any[] = [];

            for (const role of viewableRoles) {
                const filters = permissionService.buildQueryFilters(actor, role);
                filters.role = role;
                // Don't filter by isActive - return all users

                // Check if only self access
                if (permissionService.isOnlySelfAccess(actor.role as UserRole, role)) {
                    if (actor.role === role) {
                        allUsers.push(actor);
                    }
                } else {
                    const result = await userRepository.findAll(filters);
                    allUsers = allUsers.concat(result.users);
                }
            }

            // Sanitize user data
            const sanitizedUsers = allUsers.map(user => this.sanitizeUser(user));

            logger.info('Users fetched', {
                actorEmail: actor.email,
                actorRole: actor.role,
                count: sanitizedUsers.length
            });

            return res.status(200).json({
                count: sanitizedUsers.length,
                users: sanitizedUsers
            });

        } catch (error) {
            logger.error('Error fetching users:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get a specific user by ID
     * GET /api/users/:userId
     */
    public async getUserById(req: Request, res: Response): Promise<Response> {
        try {
            const { userId } = req.params;
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const actor = await userRepository.findByKeycloakId(keycloakId);
            const targetUser = await userRepository.findById(String(userId));

            if (!actor || !targetUser) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Check read permission
            const permissionCheck = permissionService.canPerformCRUD(
                actor,
                targetUser,
                CRUDAction.READ
            );

            if (!permissionCheck.allowed) {
                return res.status(403).json({
                    message: 'Permission denied',
                    reason: permissionCheck.reason
                });
            }

            logger.info('User fetched by ID', {
                actorEmail: actor.email,
                targetEmail: targetUser.email,
                targetRole: targetUser.role
            });

            return res.status(200).json({ user: this.sanitizeUser(targetUser) });

        } catch (error) {
            logger.error('Error fetching user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update a user
     * PUT /api/users/:userId
     */
    public async updateUser(req: Request, res: Response): Promise<Response> {
        try {
            // Actor and targetUser are already attached by middleware
            const { actor, targetUser } = req;
            const updates = req.body;

            if (!actor || !targetUser) {
                return res.status(400).json({ message: 'Missing required data' });
            }

            // Prevent role changes
            if (updates.role && updates.role !== targetUser.role) {
                return res.status(403).json({ message: 'Cannot change user role' });
            }

            // Prevent changing approval status through this endpoint
            delete updates.isApproved;
            delete updates.approvedBy;
            delete updates.approvedAt;

            // Update user
            const updatedUser = await userRepository.update(targetUser.id, updates);

            // If email changed, update in Keycloak too
            if (updates.email && updates.email !== targetUser.email) {
                await keycloakAdminService.updateUserEmail(targetUser.keycloakId, updates.email);
            }

            logger.info('User updated successfully', {
                actorEmail: actor.email,
                targetEmail: updatedUser?.email,
                targetId: updatedUser?.id,
                updatedFields: Object.keys(updates)
            });

            return res.status(200).json({
                message: 'User updated successfully',
                user: this.sanitizeUser(updatedUser!)
            });

        } catch (error) {
            logger.error('Error updating user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Delete a user (Super Admin only)
     * DELETE /api/users/:userId
     * Note: This performs a soft delete (database only) by setting isActive=false
     * Keycloak user is also deleted for complete removal
     */
    public async deleteUser(req: Request, res: Response): Promise<Response> {
        try {
            const { actor, targetUser } = req;

            if (!actor || !targetUser) {
                return res.status(400).json({ message: 'Missing required data' });
            }

            // Delete from Keycloak (permanent removal)
            await keycloakAdminService.deleteUser(targetUser.keycloakId);

            // Soft delete in database (set inactive)
            await userRepository.update(targetUser.id, { isActive: 0 });

            logger.info('User deleted successfully', {
                actorEmail: actor.email,
                deletedEmail: targetUser.email,
                deletedId: targetUser.id
            });

            return res.status(200).json({
                message: `User ${targetUser.email} deleted successfully`
            });

        } catch (error) {
            logger.error('Error deleting user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Activate a user (Database level only - does not affect Keycloak)
     * POST /api/users/:userId/activate
     */
    public async activateUser(req: Request, res: Response): Promise<Response> {
        try {
            const { targetUser } = req;

            if (!targetUser) {
                return res.status(400).json({ message: 'Target user not found' });
            }

            if (targetUser.isActive) {
                return res.status(400).json({ message: 'User is already active' });
            }

            // Update in database only (Keycloak user remains unchanged)
            await userRepository.update(targetUser.id, { isActive: 1 });

            logger.info('User activated successfully (database level)', {
                activatedEmail: targetUser.email,
                activatedId: targetUser.id
            });

            return res.status(200).json({
                message: `User ${targetUser.email} activated successfully`
            });

        } catch (error) {
            logger.error('Error activating user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Deactivate a user (Database level only - does not affect Keycloak)
     * POST /api/users/:userId/deactivate
     */
    public async deactivateUser(req: Request, res: Response): Promise<Response> {
        try {
            const { targetUser } = req;

            if (!targetUser) {
                return res.status(400).json({ message: 'Target user not found' });
            }

            if (!targetUser.isActive) {
                return res.status(400).json({ message: 'User is already inactive' });
            }

            // Update in database only (Keycloak user remains unchanged)
            await userRepository.update(targetUser.id, { isActive: 0 });

            logger.info('User deactivated successfully (database level)', {
                deactivatedEmail: targetUser.email,
                deactivatedId: targetUser.id
            });

            return res.status(200).json({
                message: `User ${targetUser.email} deactivated successfully`
            });

        } catch (error) {
            logger.error('Error deactivating user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get users by role
     * GET /api/users/role/:role?page=1&limit=10
     */
    public async getUsersByRole(req: Request, res: Response): Promise<Response> {
        try {
            const { role } = req.params;
            const { page, limit } = req.query;
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const actor = await userRepository.findByKeycloakId(keycloakId);
            if (!actor) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Check if actor can view this role
            const viewableRoles = permissionService.getViewableRoles(actor.role as UserRole);
            if (!viewableRoles.includes(role as UserRole)) {
                return res.status(403).json({
                    message: `You do not have permission to view ${role} users`
                });
            }

            // Build filters
            const filters = permissionService.buildQueryFilters(actor, role as UserRole);
            filters.role = role as string;
            // Don't filter by isActive - return all users

            // Parse pagination parameters
            const pageNum = page ? parseInt(page as string, 10) : undefined;
            const limitNum = limit ? parseInt(limit as string, 10) : undefined;

            const result = await userRepository.findAll(filters, pageNum, limitNum);
            const sanitizedUsers = result.users.map(user => this.sanitizeUser(user));

            // Return paginated response
            if (pageNum !== undefined && limitNum !== undefined) {
                return res.status(200).json({
                    success: true,
                    data: sanitizedUsers,
                    pagination: {
                        page: pageNum,
                        limit: limitNum,
                        total: result.total,
                        totalPages: Math.ceil(result.total / limitNum)
                    }
                });
            }

            // Return all users without pagination
            return res.status(200).json({
                success: true,
                data: sanitizedUsers,
                count: sanitizedUsers.length
            });

        } catch (error) {
            logger.error('Error fetching users by role:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get current user's profile
     * GET /api/users/me
     */
    public async getMyProfile(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            return res.status(200).json({ user: this.sanitizeUser(user) });

        } catch (error) {
            logger.error('Error fetching profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get children data for parent (only fully approved links)
     * GET /api/users/my-children
     */
    public async getMyChildren(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const parent = await userRepository.findByKeycloakId(keycloakId);
            if (!parent) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (parent.role !== 'parent') {
                return res.status(403).json({ message: 'Only parents can access this endpoint' });
            }

            // Get all fully approved links for this parent
            const approvedLinks = await parentChildLinkRepository.findFullyApprovedChildren(parent.id);

            // Get student profiles for each child
            const studentProfileRepository = AppDataSource.getRepository('StudentProfile');
            
            const children = await Promise.all(approvedLinks.map(async (link) => {
                const studentProfile = await studentProfileRepository.findOne({
                    where: { userId: link.student!.id }
                });
                
                return {
                    ...this.sanitizeUser(link.student!),
                    studentProfileId: studentProfile?.id || null,
                    linkId: link.id,
                    relationshipType: link.relationshipType,
                    linkApprovedAt: link.studentApprovedAt
                };
            }));

            logger.info('Parent fetched children data', {
                parentEmail: parent.email,
                parentId: parent.id,
                childrenCount: children.length
            });

            return res.status(200).json({
                count: children.length,
                children
            });

        } catch (error) {
            logger.error('Error fetching children for parent:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update current user's profile
     * PUT /api/users/me
     */
    public async updateMyProfile(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);
            const updates = req.body;

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Prevent changing sensitive fields
            delete updates.role;
            delete updates.isApproved;
            delete updates.approvedBy;
            delete updates.approvedAt;
            delete updates.isActive;
            delete updates.keycloakId;

            // Only students can update year, semester, and departmentId
            if (user.role !== 'student') {
                delete updates.year;
                delete updates.semester;
                delete updates.departmentId;
            }

            const updatedUser = await userRepository.update(user.id, updates);

            return res.status(200).json({
                message: 'Profile updated successfully',
                user: this.sanitizeUser(updatedUser!)
            });

        } catch (error) {
            logger.error('Error updating profile:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    // Helper method to remove sensitive data
    private sanitizeUser(user: any) {
        const { keycloakId, ...sanitized } = user;
        return sanitized;
    }

    public async roleBasedBulkUpload(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: "Unauthorized" });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: "Some users we already have in our system. Recheck your file" });
            }

            // Check if user has permission to bulk upload (e.g., admin, college admin)
            if (!['college_admin', 'super_admin'].includes(user.role)) {
                return res.status(403).json({
                    message: "You do not have permission to perform bulk upload"
                });
            }

            // Validate file upload
            if (!req.file) {
                return res.status(400).json({ message: "No file uploaded" });
            }

            // Validate Excel file type
            const allowedMimeTypes = [
                'application/vnd.ms-excel',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            ];
            if (!allowedMimeTypes.includes(req.file.mimetype)) {
                return res.status(400).json({
                    message: "Invalid file type. Please upload an Excel file (.xls or .xlsx)"
                });
            }

            // Validate role from request body
            const { role, departmentId, universityId, collegeId, courseId } = req.body;
            if (!role) {
                return res.status(400).json({ message: "Role is required" });
            }

            if (!departmentId) {
                return res.status(400).json({ message: "Department is required" });
            }

            // Validate courseId for faculty role
            if (role === 'faculty' && !courseId) {
                return res.status(400).json({ message: "Course is required for faculty" });
            }

            const department = await departmentRepository.findById(departmentId);

            if (!department) {
                return res.status(400).json({ message: "Department not found" });
            }

            const validRoles = ['student', 'faculty', 'hod'];
            if (!validRoles.includes(role)) {
                return res.status(400).json({
                    message: `Invalid role. Allowed roles: ${validRoles.join(', ')}`
                });
            }

            const XLSX = require('xlsx');
            const workbook = XLSX.readFile(req.file.path);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const excelData = XLSX.utils.sheet_to_json(worksheet);

            if (!excelData || excelData.length === 0) {
                return res.status(400).json({ message: "Excel file is empty or contains no data" });
            }

            // Validate row count - maximum 100 rows allowed
            if (excelData.length > 100) {
                return res.status(400).json({
                    message: "Excel file contains too many rows. Maximum 100 data rows allowed.",
                    details: {
                        currentRows: excelData.length,
                        maxAllowed: 100
                    }
                });
            }

            // Validate Excel columns
            const requiredColumns = ['email', 'fullname', 'mobileNumber'];
            const firstRow = excelData[0];
            const missingColumns = requiredColumns.filter(col => !(col in firstRow));

            if (missingColumns.length > 0) {
                return res.status(400).json({
                    message: `Missing required columns: ${missingColumns.join(', ')}`,
                    requiredColumns
                });
            }

            // Track created users for rollback
            const createdUsers: Array<{ keycloakId: string; dbUserId?: string; email: string }> = [];
            const results = { successful: 0, failed: 0, errors: [] as any[] };

            // Rollback function
            const rollbackCreatedUsers = async () => {
                logger.info(`Rolling back ${createdUsers.length} created users`);

                for (const user of createdUsers) {
                    try {
                        // Delete from Keycloak
                        if (user.keycloakId) {
                            await keycloakAdminService.deleteUser(user.keycloakId);
                            logger.info(`Rolled back Keycloak user: ${user.email}`);
                        }
                    } catch (keycloakError) {
                        logger.error(`Failed to rollback Keycloak user ${user.email}:`, keycloakError);
                    }

                    try {
                        // Permanently delete from database
                        if (user.dbUserId) {
                            const deleted = await userRepository.permanentDelete(user.dbUserId);
                            if (deleted) {
                                logger.info(`Permanently deleted database user: ${user.email}`);
                            } else {
                                logger.warn(`Failed to delete database user ${user.email}: User not found`);
                            }
                        }
                    } catch (dbError) {
                        logger.error(`Failed to rollback database user ${user.email}:`, dbError);
                    }
                }
            };

            // Pre-validate all rows first
            const validationErrors: any[] = [];
            for (let index = 0; index < excelData.length; index++) {
                const row = excelData[index];
                const rowNumber = index + 2;

                // Validate row data
                if (!row.email || !row.fullname || !row.mobileNumber) {
                    validationErrors.push({
                        row: rowNumber,
                        email: row.email || 'N/A',
                        reason: 'Missing required fields (email, fullname, mobileNumber)'
                    });
                    continue;
                }

                // Check if user already exists
                const existingUser = await userRepository.findByEmail(row.email);
                if (existingUser) {
                    validationErrors.push({
                        row: rowNumber,
                        email: row.email,
                        reason: 'User with this email already exists'
                    });
                    continue;
                }
            }

            // If any validation errors, return early without creating any users
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    message: 'Validation failed for some rows. No users were created.',
                    results: {
                        total: excelData.length,
                        successful: 0,
                        failed: validationErrors.length,
                        errors: validationErrors
                    }
                });
            }

            // Process each row - now we know all are valid
            try {
                for (let index = 0; index < excelData.length; index++) {
                    const row = excelData[index];
                    const rowNumber = index + 2;

                    // Create new user data
                    const newUserData = {
                        email: row.email.trim(),
                        fullname: row.fullname.trim(),
                        mobileNumber: row.mobileNumber,
                        role: role,
                        isActive: 1,
                        createdAt: new Date(),
                        departmentId: departmentId,
                        universityId: universityId,
                        collegeId: collegeId,
                        isApproved: 1,
                        ...(role === 'faculty' && courseId && { courseId: courseId })
                    };

                    // Create user in Keycloak first
                    const signupPayload: any = {
                        email: row.email.trim(),
                        username: row.email.trim(),
                        role: role,
                        enabled: true,
                    };

                    // Attach optional attributes
                    if (departmentId) signupPayload.departmentId = departmentId;
                    if (row.year) signupPayload.year = Number(row.year);

                    const keycloakUserId = await keycloakAdminService.createBulkUploadUser(signupPayload, true);

                    // Track created user for potential rollback
                    createdUsers.push({
                        keycloakId: keycloakUserId,
                        email: row.email.trim()
                    });

                    // Create user in database
                    const createdUser = await userRepository.create({ ...newUserData, keycloakId: keycloakUserId });

                    // Update tracking with database ID
                    createdUsers[createdUsers.length - 1].dbUserId = createdUser.id;

                    results.successful++;

                    // Send password reset email (non-critical, don't fail on this)
                    try {
                        await keycloakAdminService.executeActionsEmail(keycloakUserId);
                    } catch (emailErr: any) {
                        logger.warn("Password reset email failed", {
                            email: row.email,
                            status: emailErr?.response?.status,
                            data: emailErr?.response?.data,
                        });
                    }
                }
            } catch (error) {
                // If any error occurs during processing, rollback all created users
                logger.error('Error during bulk upload, initiating rollback:', error);
                await rollbackCreatedUsers();

                return res.status(500).json({
                    message: 'Bulk upload failed. All created users have been rolled back.',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    results: {
                        total: excelData.length,
                        successful: 0,
                        failed: excelData.length,
                        rolledBack: createdUsers.length
                    }
                });
            }

            // Delete uploaded file
            const fs = require('fs');
            if (req.file) {
                fs.unlink(req.file.path, (err: any) => {
                    if (err) logger.warn('Failed to delete uploaded file', { path: req.file?.path });
                });
            }

            // Since we use all-or-nothing approach, this should only be reached on complete success
            return res.status(200).json({
                message: `Bulk upload completed successfully. ${results.successful} users created.`,
                results: {
                    total: excelData.length,
                    successful: results.successful,
                    failed: results.failed
                }
            });

        } catch (error) {
            logger.error('Error in bulk upload:', error);
            return res.status(500).json({
                message: 'Internal server error during bulk upload',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async studentBasedBulkUpload(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: "Unauthorized" });
            }

            const user = await userRepository.findByKeycloakId(keycloakId);

            if (!user) {
                return res.status(404).json({ message: "Some users we already have in our system. Recheck your file" });
            }

            // Check if user has permission to bulk upload (e.g., admin, college admin)
            if (!['college_admin', 'super_admin', 'hod'].includes(user.role)) {
                return res.status(403).json({
                    message: "You do not have permission to perform bulk upload"
                });
            }

            // Validate file upload
            if (!req.file) {
                return res.status(400).json({ message: "No file uploaded" });
            }

            // Validate Excel file type
            const allowedMimeTypes = [
                'application/vnd.ms-excel',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            ];
            if (!allowedMimeTypes.includes(req.file.mimetype)) {
                return res.status(400).json({
                    message: "Invalid file type. Please upload an Excel file (.xls or .xlsx)"
                });
            }

            // Validate role from request body
            const { role, departmentId, universityId, collegeId, year, semester, division, courseId } = req.body;
            if (!role) {
                return res.status(400).json({ message: "Role is required" });
            }

            if (!departmentId) {
                return res.status(400).json({ message: "Department is required" });
            }

            const department = await departmentRepository.findById(departmentId);

            if (!department) {
                return res.status(400).json({ message: "Department not found" });
            }

            const validRoles = ['student', 'faculty', 'hod'];
            if (!validRoles.includes(role)) {
                return res.status(400).json({
                    message: `Invalid role. Allowed roles: ${validRoles.join(', ')}`
                });
            }

            const XLSX = require('xlsx');
            const workbook = XLSX.readFile(req.file.path);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const excelData = XLSX.utils.sheet_to_json(worksheet);

            if (!excelData || excelData.length === 0) {
                return res.status(400).json({ message: "Excel file is empty or contains no data" });
            }

            // Validate row count - maximum 100 rows allowed
            if (excelData.length > 100) {
                return res.status(400).json({
                    message: "Excel file contains too many rows. Maximum 100 data rows allowed.",
                    details: {
                        currentRows: excelData.length,
                        maxAllowed: 100
                    }
                });
            }

            // Validate Excel columns
            const requiredColumns = ['email', 'fullname', 'mobileNumber'];
            const firstRow = excelData[0];
            const missingColumns = requiredColumns.filter(col => !(col in firstRow));

            if (missingColumns.length > 0) {
                return res.status(400).json({
                    message: `Missing required columns: ${missingColumns.join(', ')}`,
                    requiredColumns
                });
            }

            // Track created users for rollback
            const createdUsers: Array<{ keycloakId: string; dbUserId?: string; email: string }> = [];
            const results = { successful: 0, failed: 0, errors: [] as any[] };

            // Rollback function
            const rollbackCreatedUsers = async () => {
                logger.info(`Rolling back ${createdUsers.length} created users`);

                for (const user of createdUsers) {
                    try {
                        // Delete from Keycloak
                        if (user.keycloakId) {
                            await keycloakAdminService.deleteUser(user.keycloakId);
                            logger.info(`Rolled back Keycloak user: ${user.email}`);
                        }
                    } catch (keycloakError) {
                        logger.error(`Failed to rollback Keycloak user ${user.email}:`, keycloakError);
                    }

                    try {
                        // Permanently delete from database
                        if (user.dbUserId) {
                            const deleted = await userRepository.permanentDelete(user.dbUserId);
                            if (deleted) {
                                logger.info(`Permanently deleted database user: ${user.email}`);
                            } else {
                                logger.warn(`Failed to delete database user ${user.email}: User not found`);
                            }
                        }
                    } catch (dbError) {
                        logger.error(`Failed to rollback database user ${user.email}:`, dbError);
                    }
                }
            };

            // Pre-validate all rows first
            const validationErrors: any[] = [];
            for (let index = 0; index < excelData.length; index++) {
                const row = excelData[index];
                const rowNumber = index + 2;

                // Validate row data
                if (!row.email || !row.fullname || !row.mobileNumber) {
                    validationErrors.push({
                        row: rowNumber,
                        email: row.email || 'N/A',
                        reason: 'Missing required fields (email, fullname, mobileNumber)'
                    });
                    continue;
                }

                // Check if user already exists
                const existingUser = await userRepository.findByEmail(row.email);
                if (existingUser) {
                    validationErrors.push({
                        row: rowNumber,
                        email: row.email,
                        reason: 'User with this email already exists'
                    });
                    continue;
                }
            }

            // If any validation errors, return early without creating any users
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    message: 'Validation failed for some rows. No users were created.',
                    results: {
                        total: excelData.length,
                        successful: 0,
                        failed: validationErrors.length,
                        errors: validationErrors
                    }
                });
            }

            // Process each row - now we know all are valid
            try {
                for (let index = 0; index < excelData.length; index++) {
                    const row = excelData[index];
                    const rowNumber = index + 2;

                    // Create new user data
                    const newUserData = {
                        email: row.email.trim(),
                        fullname: row.fullname.trim(),
                        mobileNumber: row.mobileNumber,
                        role: role,
                        isActive: 1,
                        createdAt: new Date(),
                        departmentId: departmentId,
                        universityId: universityId,
                        year: year,
                        semester: semester,
                        division: division,
                        collegeId: collegeId,
                        isApproved: 1,
                        courseId: courseId || null
                    };

                    // Create user in Keycloak first
                    const signupPayload: any = {
                        email: row.email.trim(),
                        username: row.email.trim(),
                        role: role,
                        enabled: true,
                    };

                    // Attach optional attributes
                    if (departmentId) signupPayload.departmentId = departmentId;
                    if (row.year) signupPayload.year = Number(row.year);

                    const keycloakUserId = await keycloakAdminService.createBulkUploadUser(signupPayload, true);

                    // Track created user for potential rollback
                    createdUsers.push({
                        keycloakId: keycloakUserId,
                        email: row.email.trim()
                    });

                    // Create user in database
                    const createdUser = await userRepository.create({ ...newUserData, keycloakId: keycloakUserId });

                    // Update tracking with database ID
                    createdUsers[createdUsers.length - 1].dbUserId = createdUser.id;

                    results.successful++;

                    // Send password reset email (non-critical, don't fail on this)
                    try {
                        await keycloakAdminService.executeActionsEmail(keycloakUserId);
                    } catch (emailErr: any) {
                        logger.warn("Password reset email failed", {
                            email: row.email,
                            status: emailErr?.response?.status,
                            data: emailErr?.response?.data,
                        });
                    }
                }
            } catch (error) {
                // If any error occurs during processing, rollback all created users
                logger.error('Error during bulk upload, initiating rollback:', error);
                await rollbackCreatedUsers();

                return res.status(500).json({
                    message: 'Bulk upload failed. All created users have been rolled back.',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    results: {
                        total: excelData.length,
                        successful: 0,
                        failed: excelData.length,
                        rolledBack: createdUsers.length
                    }
                });
            }

            // Delete uploaded file
            const fs = require('fs');
            if (req.file) {
                fs.unlink(req.file.path, (err: any) => {
                    if (err) logger.warn('Failed to delete uploaded file', { path: req.file?.path });
                });
            }

            // Since we use all-or-nothing approach, this should only be reached on complete success
            return res.status(200).json({
                message: `Bulk upload completed successfully. ${results.successful} students created.`,
                results: {
                    total: excelData.length,
                    successful: results.successful,
                    failed: results.failed
                }
            });

        } catch (error) {
            logger.error('Error in bulk upload:', error);
            return res.status(500).json({
                message: 'Internal server error during bulk upload',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    public async studentUpdateDSYBulkUpload(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: "Unauthorized" });
            }

            const actor = await userRepository.findByKeycloakId(keycloakId);

            if (!actor) {
                return res.status(404).json({ message: "User not found" });
            }

            // Check if user has permission to perform bulk update
            if (!['college_admin', 'super_admin', 'hod'].includes(actor.role)) {
                return res.status(403).json({
                    message: "You do not have permission to perform bulk update"
                });
            }

            // Validate file upload
            if (!req.file) {
                return res.status(400).json({ message: "No file uploaded" });
            }

            // Validate Excel file type
            const allowedMimeTypes = [
                'application/vnd.ms-excel',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            ];
            if (!allowedMimeTypes.includes(req.file.mimetype)) {
                return res.status(400).json({
                    message: "Invalid file type. Please upload an Excel file (.xls or .xlsx)"
                });
            }

            // Validate request body parameters
            const { role, departmentId, universityId, collegeId, year, semester, division } = req.body;

            if (!role) {
                return res.status(400).json({ message: "Role is required" });
            }

            if (!departmentId) {
                return res.status(400).json({ message: "Department is required" });
            }

            if (!universityId) {
                return res.status(400).json({ message: "University is required" });
            }

            if (!collegeId) {
                return res.status(400).json({ message: "College is required" });
            }

            if (!year) {
                return res.status(400).json({ message: "Year is required" });
            }

            if (!semester) {
                return res.status(400).json({ message: "Semester is required" });
            }

            if (!division) {
                return res.status(400).json({ message: "Division is required" });
            }

            // Validate role - only students can be updated through this endpoint
            const validRoles = ['student'];
            if (!validRoles.includes(role)) {
                return res.status(400).json({
                    message: `Invalid role. Only student role is allowed for updates`
                });
            }

            // Validate department exists
            const department = await departmentRepository.findById(departmentId);
            if (!department) {
                return res.status(400).json({ message: "Department not found" });
            }

            // Validate year, semester, and division values
            const validYears = [1, 2, 3, 4];
            const validSemesters = ['1', '2', '3', '4', '5', '6', '7', '8'];
            const validDivisions = ['A', 'B', 'C', 'D', 'E'];

            if (!validYears.includes(Number(year))) {
                return res.status(400).json({
                    message: `Invalid year. Valid years: ${validYears.join(', ')}`
                });
            }

            if (!validSemesters.includes(String(semester))) {
                return res.status(400).json({
                    message: `Invalid semester. Valid semesters: ${validSemesters.join(', ')}`
                });
            }

            if (!validDivisions.includes(division.toUpperCase())) {
                return res.status(400).json({
                    message: `Invalid division. Valid divisions: ${validDivisions.join(', ')}`
                });
            }

            // Read and validate Excel file
            const XLSX = require('xlsx');
            const workbook = XLSX.readFile(req.file.path);
            const sheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[sheetName];
            const excelData = XLSX.utils.sheet_to_json(worksheet);

            if (!excelData || excelData.length === 0) {
                return res.status(400).json({ message: "Excel file is empty or contains no data" });
            }

            // Validate row count - maximum 100 rows allowed
            if (excelData.length > 100) {
                return res.status(400).json({
                    message: "Excel file contains too many rows. Maximum 100 data rows allowed.",
                    details: {
                        currentRows: excelData.length,
                        maxAllowed: 100
                    }
                });
            }

            // Validate Excel columns - only email is required
            const requiredColumns = ['email'];
            const firstRow = excelData[0];
            const missingColumns = requiredColumns.filter(col => !(col in firstRow));

            if (missingColumns.length > 0) {
                return res.status(400).json({
                    message: `Missing required columns: ${missingColumns.join(', ')}`,
                    requiredColumns
                });
            }

            // Track updated users for rollback
            const updatedUsers: Array<{
                userId: string;
                email: string;
                originalData: { year?: number; semester?: string; division?: string; departmentId?: string; universityId?: string; collegeId?: string; }
            }> = [];
            const results = { successful: 0, failed: 0, errors: [] as any[] };

            // Rollback function to restore original user data
            const rollbackUpdatedUsers = async () => {
                logger.info(`Rolling back ${updatedUsers.length} updated users`);

                for (const userUpdate of updatedUsers) {
                    try {
                        await userRepository.update(userUpdate.userId, userUpdate.originalData);
                        logger.info(`Rolled back user: ${userUpdate.email}`);
                    } catch (rollbackError) {
                        logger.error(`Failed to rollback user ${userUpdate.email}:`, rollbackError);
                    }
                }
            };

            // Pre-validate all rows first
            const validationErrors: any[] = [];
            const usersToUpdate: Array<{ user: any; email: string; rowNumber: number }> = [];

            for (let index = 0; index < excelData.length; index++) {
                const row = excelData[index];
                const rowNumber = index + 2;

                // Validate email exists in row
                if (!row.email || typeof row.email !== 'string' || !row.email.trim()) {
                    validationErrors.push({
                        row: rowNumber,
                        email: row.email || 'N/A',
                        reason: 'Email is required and must be a valid string'
                    });
                    continue;
                }

                const email = row.email.trim().toLowerCase();

                // Validate email format
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    validationErrors.push({
                        row: rowNumber,
                        email: email,
                        reason: 'Invalid email format'
                    });
                    continue;
                }

                // Check if user exists
                const existingUser = await userRepository.findByEmail(email);
                if (!existingUser) {
                    validationErrors.push({
                        row: rowNumber,
                        email: email,
                        reason: 'User with this email does not exist in the system'
                    });
                    continue;
                }

                // Check if user is a student
                if (existingUser.role !== 'student') {
                    validationErrors.push({
                        row: rowNumber,
                        email: email,
                        reason: `User is not a student (current role: ${existingUser.role})`
                    });
                    continue;
                }

                // Check if user is active
                if (!existingUser.isActive) {
                    validationErrors.push({
                        row: rowNumber,
                        email: email,
                        reason: 'User account is inactive'
                    });
                    continue;
                }

                // Check if user is approved
                if (!existingUser.isApproved) {
                    validationErrors.push({
                        row: rowNumber,
                        email: email,
                        reason: 'User account is not approved'
                    });
                    continue;
                }

                // Check for permission constraints based on actor role
                if (actor.role === 'hod') {
                    // HOD can only update students in their department
                    if (existingUser.departmentId !== actor.departmentId) {
                        validationErrors.push({
                            row: rowNumber,
                            email: email,
                            reason: 'You can only update students in your department'
                        });
                        continue;
                    }
                } else if (actor.role === 'college_admin') {
                    // College admin can only update students in their college
                    if (existingUser.collegeId !== actor.collegeId) {
                        validationErrors.push({
                            row: rowNumber,
                            email: email,
                            reason: 'You can only update students in your college'
                        });
                        continue;
                    }
                }

                usersToUpdate.push({
                    user: existingUser,
                    email: email,
                    rowNumber: rowNumber
                });
            }

            // If any validation errors, return early without updating any users
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    message: 'Validation failed for some rows. No users were updated.',
                    results: {
                        total: excelData.length,
                        successful: 0,
                        failed: validationErrors.length,
                        errors: validationErrors
                    }
                });
            }

            // Process each user update - now we know all are valid
            try {
                for (const userToUpdate of usersToUpdate) {
                    const { user, email, rowNumber } = userToUpdate;

                    // Store original data for rollback
                    const originalData = {
                        year: user.year,
                        semester: user.semester,
                        division: user.division,
                        departmentId: user.departmentId,
                        universityId: user.universityId,
                        collegeId: user.collegeId
                    };

                    // Prepare update data
                    const updateData = {
                        year: Number(year),
                        semester: String(semester),
                        division: division.toUpperCase(),
                        departmentId: departmentId,
                        universityId: universityId,
                        collegeId: collegeId,
                        updatedAt: new Date()
                    };

                    // Update user in database
                    const updatedUser = await userRepository.update(user.id, updateData);

                    if (!updatedUser) {
                        throw new Error(`Failed to update user with email: ${email}`);
                    }

                    // Track updated user for potential rollback
                    updatedUsers.push({
                        userId: user.id,
                        email: email,
                        originalData: originalData
                    });

                    results.successful++;

                    logger.info('Student updated successfully', {
                        actorEmail: actor.email,
                        studentEmail: email,
                        studentId: user.id,
                        updatedFields: Object.keys(updateData)
                    });
                }
            } catch (error) {
                // If any error occurs during processing, rollback all updated users
                logger.error('Error during bulk update, initiating rollback:', error);
                await rollbackUpdatedUsers();

                return res.status(500).json({
                    message: 'Bulk update failed. All user changes have been rolled back.',
                    error: error instanceof Error ? error.message : 'Unknown error',
                    results: {
                        total: excelData.length,
                        successful: 0,
                        failed: excelData.length,
                        rolledBack: updatedUsers.length
                    }
                });
            }

            // Delete uploaded file
            const fs = require('fs');
            if (req.file) {
                fs.unlink(req.file.path, (err: any) => {
                    if (err) logger.warn('Failed to delete uploaded file', { path: req.file?.path });
                });
            }

            // Success response
            return res.status(200).json({
                message: `Bulk update completed successfully. ${results.successful} students updated.`,
                results: {
                    total: excelData.length,
                    successful: results.successful,
                    failed: results.failed
                },
                updatedFields: {
                    year: Number(year),
                    semester: String(semester),
                    division: division.toUpperCase(),
                    departmentId: departmentId,
                    universityId: universityId,
                    collegeId: collegeId
                }
            });

        } catch (error) {
            logger.error('Error in bulk update:', error);
            return res.status(500).json({
                message: 'Internal server error during bulk update',
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }
}