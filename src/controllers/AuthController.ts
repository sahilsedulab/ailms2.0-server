import { Request, Response } from 'express';
import axios from 'axios';
import { SignupPayload, KeycloakAdminService } from '../services/KeycloakAdminService';
import { UserRepository } from '../repositories/UserRepository';
import { UniversityRepository } from '../repositories/OrganizationRepository';
import { ParentChildLinkRepository } from '../repositories/ParentChildLinkRepository';
import { getUserFromToken } from '../middlewares/rbac';
import { User } from '../entities/User';
import logger from '../utils/logger';
import { ActivityService } from '../services/ActivityService'; 

declare module 'express-serve-static-core' {
    interface Request {
        kauth?: {
            grant: {
                access_token: {
                    content: {
                        preferred_username: string;
                        // Include other common JWT claims here
                        resource_access: {
                            [clientId: string]: {
                                roles: string[];
                            };
                        };
                        sub: string;
                        email?: string;
                    };
                };
            };
        };
    }
}

const keycloakAdminService = new KeycloakAdminService();
const userRepository = new UserRepository();
const universityRepository = new UniversityRepository();
const parentChildLinkRepository = new ParentChildLinkRepository();
const activityService = new ActivityService();

// Helper to check if necessary fields for a role are present
function validateSignupPayload(payload: SignupPayload, requiredFields: string[]): string[] {
    const missingFields: string[] = [];
    
    // Convert payload to key-value map for easy checking
    const payloadMap: { [key: string]: any } = payload as any; 

    for (const field of requiredFields) {
        // Use a weak check (null/undefined/empty string)
        if (!payloadMap[field]) {
            missingFields.push(field);
        }
    }
    return missingFields;
}

// Role-specific required fields
const RoleRequirements: { [key: string]: string[] } = {
    super_admin: [], // Super admin doesn't need any org-specific fields
    university_admin: ['universityName', 'universityLocation'], // Creates own university (code is optional)
    college_admin: ['universityId', 'collegeId'],
    hod: ['universityId', 'collegeId', 'departmentId'],
    faculty: ['universityId', 'collegeId', 'departmentId'],
    student: ['universityId', 'collegeId', 'departmentId', 'year'],
    parent: [], // Parent doesn't need organizational fields initially
};

export class AuthController {
    
    /**
     * Login endpoint - Get JWT token from Keycloak
     * Route: POST /api/auth/login
     */
    public async login(req: Request, res: Response): Promise<Response> {
        const { email, password } = req.body;

        logger.info(`Login attempt for email: ${email}`, { ip: req.ip });

        if (!email || !password) {
            logger.warn(`Login failed: Missing credentials`, { email, ip: req.ip });
            return res.status(400).json({ message: 'Email and password are required' });
        }

        try {
            // 1) Get user from DB first (so we can tell if rejected / pending BEFORE contacting Keycloak)
            const user = await userRepository.findByEmail(email);

            // If user exists and was rejected -> send rejected message immediately
            if (user && user.isRejected) {
                let rejectorRole = 'admin';
                if (user.rejectedBy) {
                    const rejector = await userRepository.findByKeycloakId(user.rejectedBy);
                    if (rejector) {
                        rejectorRole = rejector.role
                            .split('_')
                            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                            .join(' ');
                    }
                }

                logger.warn(`Login rejected: User ${email} was rejected by ${rejectorRole}`, {
                    email,
                    rejectedBy: rejectorRole,
                    rejectedAt: user.rejectedAt
                });
                return res.status(422).json({
                    message: `Your registration was rejected by ${rejectorRole}.`,
                    reason: user.rejectionReason || 'No reason provided',
                    rejectedAt: user.rejectedAt
                });
            }

            // If user exists and not approved -> pending (except parent role)
            if (user && !user.isApproved && user.role !== 'parent') {
                logger.warn(`Login rejected: User ${email} pending approval`, { email, role: user.role });
                return res.status(403).json({
                    message: 'Your account is pending approval. Please wait for your manager to approve your registration.'
                });
            }

            // 2) Now call Keycloak (only after we've handled rejected/pending)
            const tokenUrl = `${process.env.KEYCLOAK_BASE_URL}/realms/${process.env.KEYCLOAK_REALM}/protocol/openid-connect/token`;

            const response = await axios.post(
                tokenUrl,
                new URLSearchParams({
                    grant_type: 'password',
                    client_id: process.env.KEYCLOAK_CLIENT_ID!,
                    client_secret: process.env.KEYCLOAK_CLIENT_SECRET!,
                    username: email,
                    password: password
                }),
                {
                    headers: {
                        'Content-Type': 'application/x-www-form-urlencoded'
                    }
                }
            );

            // If user was not found locally, still return token (optional) — you already include user: null in response.
            logger.info(`Login successful for user: ${email}`, { 
                email, 
                role: user?.role,
                userId: user?.id 
            });

            return res.status(200).json({
                message: 'Login successful',
                access_token: response.data.access_token,
                refresh_token: response.data.refresh_token,
                expires_in: response.data.expires_in,
                token_type: response.data.token_type,
                user: user ? {
                    id: user.id,
                    email: user.email,
                    fullname: user.fullname,
                    role: user.role,
                    isApproved: user.isApproved,
                    isActive: user.isActive,
                    universityId: user.universityId,
                    collegeId: user.collegeId,
                    departmentId: user.departmentId,
                    universityName: user.universityName,
                    collegeName: user.collegeName
                } : null
            });

        } catch (error) {
            // If Keycloak rejects the token request (invalid credentials / disabled), handle gracefully.
            if (axios.isAxiosError(error)) {
                const status = error.response?.status;
                const errorData = error.response?.data;

                // Invalid credentials
                if (status === 401) {
                    logger.warn(`Login failed: Invalid credentials for ${email}`, { email, ip: req.ip });
                    return res.status(401).json({ message: 'Invalid email or password' });
                }

                // invalid_grant — could be wrong password or account disabled
                if (status === 400 && errorData?.error === 'invalid_grant') {
                    const desc: string = errorData?.error_description || '';

                    // If KC says account disabled, consult local DB to decide between rejected or pending
                    if (desc.toLowerCase().includes('account disabled') || desc.toLowerCase().includes('disabled')) {
                        // Attempt to read user from DB (in case it wasn't found earlier)
                        try {
                            const user = await userRepository.findByEmail(email);
                            if (user && user.isRejected) {
                                let rejectorRole = 'admin';
                                if (user.rejectedBy) {
                                    const rejector = await userRepository.findByKeycloakId(user.rejectedBy);
                                    if (rejector) {
                                        rejectorRole = rejector.role
                                            .split('_')
                                            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                                            .join(' ');
                                    }
                                }
                                return res.status(422).json({
                                    message: `Your registration was rejected by ${rejectorRole}.`,
                                    reason: user.rejectionReason || 'No reason provided',
                                    rejectedAt: user.rejectedAt
                                });
                            }

                            // If not rejected, fall back to pending account message
                            return res.status(403).json({
                                message: 'Your account is pending approval. Please wait for your manager to approve your registration.'
                            });
                        } catch (dbErr) {
                            console.error('Error reading user during KC disabled handling:', dbErr);
                            return res.status(500).json({ message: 'Login failed. Please try again.' });
                        }
                    }

                    // Other invalid_grant cases -> invalid credentials
                    return res.status(401).json({ message: 'Invalid email or password' });
                }

                console.error('Login error:', { status, data: errorData });
            }

            return res.status(500).json({ message: 'Login failed. Please try again.' });
        }
    }

    
    /**
     * Handles the custom user signup process for various roles.
     * Route: POST /api/auth/signup/:role
     */
    public async signup(req: Request, res: Response): Promise<Response> {
        // Get the role from the URL parameter
        const role = req.params.role as keyof typeof RoleRequirements;

        logger.info(`Signup attempt for role: ${role}`, { 
            role, 
            email: req.body.email,
            ip: req.ip 
        });

        if (!RoleRequirements[role]) {
            logger.warn(`Invalid signup role: ${role}`, { role, ip: req.ip });
            return res.status(400).json({ message: `Invalid signup role: ${role}` });
        }

        // Base required fields for every user
        const baseFields = ['fullname', 'email', 'mobileNumber', 'password'];
        const requiredFields = [...baseFields, ...RoleRequirements[role]];

        const payload: SignupPayload = { 
            ...req.body, 
            role, 
            username: req.body.email // Use email as username standard
        };
        
        // 1. Validation
        const missing = validateSignupPayload(payload, requiredFields);
        if (missing.length > 0) {
            logger.warn(`Signup validation failed: Missing fields`, { 
                role, 
                email: payload.email,
                missing 
            });
            return res.status(400).json({ message: 'Missing fields for role', required: missing });
        }
        
        try {
            // 2. Check for existing admin if role is university_admin or college_admin
            if (role === 'university_admin' && payload.universityId) {
                const existingAdmin = await userRepository.findUniversityAdmin(payload.universityId);
                if (existingAdmin) {
                    logger.warn(`Signup blocked: University already has admin`, {
                        role,
                        universityId: payload.universityId,
                        existingAdmin: existingAdmin.email,
                        attemptedBy: payload.email
                    });
                    return res.status(409).json({
                        message: 'This university already has an admin.',
                        existingAdmin: {
                            fullname: existingAdmin.fullname,
                            email: existingAdmin.email
                        }
                    });
                }
            }

            if (role === 'college_admin' && payload.collegeId) {
                const existingAdmin = await userRepository.findCollegeAdmin(payload.collegeId);
                if (existingAdmin) {
                    logger.warn(`Signup blocked: College already has admin`, {
                        role,
                        collegeId: payload.collegeId,
                        existingAdmin: existingAdmin.email,
                        attemptedBy: payload.email
                    });
                    return res.status(409).json({
                        message: 'This college already has an admin.',
                        existingAdmin: {
                            fullname: existingAdmin.fullname,
                            email: existingAdmin.email
                        }
                    });
                }
            }

            // Check if HOD already exists for the department
            if (role === 'hod' && payload.departmentId) {
                const existingHod = await userRepository.findByDepartmentIdAndRole(payload.departmentId, 'hod');
                if (existingHod) {
                    logger.warn(`Signup blocked: Department already has HOD`, {
                        role,
                        departmentId: payload.departmentId,
                        existingHod: existingHod.email,
                        attemptedBy: payload.email
                    });
                    return res.status(409).json({
                        message: 'This department already has a Head of Department (HOD). Only one HOD is allowed per department.',
                        existingHod: {
                            fullname: existingHod.fullname,
                            email: existingHod.email
                        }
                    });
                }
            }

            // 3. Determine if user needs approval (super_admin and parent don't need initial approval)
            // Parent will be approved per child-link basis
            const needsApproval = role !== 'super_admin' && role !== 'parent';
            
            let universityId = payload.universityId;
            
            // 4. If university_admin, create the university first
            if (role === 'university_admin') {
                const universityData: any = {
                    name: (req.body as any).universityName,
                    address: (req.body as any).universityLocation,
                    contactEmail: payload.email,
                    contactPhone: payload.mobileNumber,
                    isActive: 1
                    // createdBy will be set after user creation
                };
                
                // Add code only if provided
                if ((req.body as any).universityCode) {
                    universityData.code = (req.body as any).universityCode;
                }

                // Handle logo if provided (base64 encoded)
                if ((req.body as any).universityLogo) {
                    try {
                        const logoBase64 = (req.body as any).universityLogo;
                        // Extract base64 data (remove data:image/...;base64, prefix)
                        const matches = logoBase64.match(/data:image\/(\w+);base64,(.+)/);
                        let base64Data = logoBase64;
                        let imageType = 'png';
                        
                        if (matches) {
                            imageType = matches[1];
                            base64Data = matches[2];
                        } else {
                            base64Data = logoBase64.split(',')[1] || logoBase64;
                        }
                        
                        const buffer = Buffer.from(base64Data, 'base64');
                        
                        // Generate filename with proper extension
                        const timestamp = Date.now();
                        const filename = `university-logo-${timestamp}.${imageType === 'jpeg' ? 'jpg' : imageType}`;
                        const filepath = `uploads/university-logos/${filename}`;
                        
                        // Use proper utility functions
                        const { getAbsoluteFilePath, ensureDirectoryExists } = require('../utils/uploadPaths');
                        const fs = require('fs');
                        const pathModule = require('path');
                        
                        const absolutePath = getAbsoluteFilePath(filepath);
                        const dir = pathModule.dirname(absolutePath);
                        ensureDirectoryExists(dir);
                        
                        // Save file
                        fs.writeFileSync(absolutePath, buffer);
                        logger.info('University logo saved', { filepath, absolutePath, size: buffer.length });
                        universityData.logoUrl = filepath; // Store relative path without leading slash
                    } catch (logoError) {
                        logger.warn('Failed to save university logo:', logoError);
                        // Continue without logo if saving fails
                    }
                }
                
                const university = await universityRepository.create(universityData);
                universityId = university.id;
            }

            // 4b. If college_admin, update college with logo if provided
            if (role === 'college_admin' && payload.collegeId && (req.body as any).collegeLogo) {
                try {
                    const logoBase64 = (req.body as any).collegeLogo;
                    const matches = logoBase64.match(/data:image\/(\w+);base64,(.+)/);
                    let base64Data = logoBase64;
                    let imageType = 'png';
                    
                    if (matches) {
                        imageType = matches[1];
                        base64Data = matches[2];
                    } else {
                        base64Data = logoBase64.split(',')[1] || logoBase64;
                    }
                    
                    const buffer = Buffer.from(base64Data, 'base64');
                    
                    const timestamp = Date.now();
                    const filename = `college-logo-${timestamp}.${imageType === 'jpeg' ? 'jpg' : imageType}`;
                    const filepath = `uploads/college-logos/${filename}`;
                    
                    // Use proper utility functions
                    const { getAbsoluteFilePath, ensureDirectoryExists } = require('../utils/uploadPaths');
                    const fs = require('fs');
                    const pathModule = require('path');
                    
                    const absolutePath = getAbsoluteFilePath(filepath);
                    const dir = pathModule.dirname(absolutePath);
                    ensureDirectoryExists(dir);
                    
                    fs.writeFileSync(absolutePath, buffer);
                    logger.info('College logo saved', { filepath, absolutePath, size: buffer.length });
                    
                    const collegeRepository = require('../repositories/OrganizationRepository').CollegeRepository;
                    const collegeRepo = new collegeRepository();
                    await collegeRepo.update(payload.collegeId, {
                        logoUrl: filepath // Store relative path without leading slash
                    });
                } catch (logoError) {
                    logger.warn('Failed to save college logo:', logoError);
                    // Continue without logo if saving fails
                }
            }
            
            // 5. Create User in Keycloak (enabled for parent and super_admin, disabled for others)
            const keycloakUserId = await keycloakAdminService.createUser(payload, !needsApproval);
    
            // 6. Save user to local database
            const userData: Partial<User> = {
                keycloakId: keycloakUserId,
                email: payload.email,
                fullname: payload.fullname,
                mobileNumber: payload.mobileNumber,
                role: payload.role,
                isApproved: !needsApproval ? 1 : 0, // Super admin and parent are auto-approved
                isActive: 1,
                universityId: universityId,
                collegeId: payload.collegeId,
                departmentId: payload.departmentId,
                courseId: payload.courseId,
                year: payload.year,
            };

            // Note: universityName and collegeName will be automatically populated by UserRepository.create()
            const newUser = await userRepository.create(userData);
            
            // 7. Update university createdBy if university_admin
            if (role === 'university_admin' && universityId) {
                await universityRepository.update(universityId, {
                    createdBy: newUser.id
                });
            }

            const message = role === 'parent'
                ? `Parent account created successfully. You can now add your children from your dashboard.`
                : needsApproval 
                    ? `User registered successfully as ${role}. Awaiting approval from your manager.`
                    : `User created successfully as ${role}. You can now log in.`;

            logger.info(`Signup successful`, {
                userId: newUser.id,
                email: newUser.email,
                role: newUser.role,
                needsApproval,
                universityId,
                collegeId: payload.collegeId
            });

            return res.status(201).json({ 
                message,
                needsApproval,
                userId: newUser.id,
                ...(role === 'university_admin' && { universityId })
            });

        } catch (error) {
            if (axios.isAxiosError(error) && error.response?.status === 409) {
                logger.warn(`Signup failed: User already exists`, { email: payload.email });
                return res.status(409).json({ message: 'User already exists.' });
            }
            // Log error without sensitive details
            if (axios.isAxiosError(error)) {
                logger.error('Signup error:', {
                    status: error.response?.status,
                    message: error.message,
                    role: payload.role,
                    email: payload.email
                });
            } else {
                logger.error('Signup error:', { 
                    error: error instanceof Error ? error.message : 'Unknown error',
                    role: payload.role,
                    email: payload.email
                });
            }
            return res.status(500).json({ 
                message: 'Internal server error during registration.'
            });
        }
    }

    /**
     * Example of a protected endpoint accessible only with a valid JWT.
     */
    public protectedExample(req: Request, res: Response): Response {
        // Access verified token data via req.kauth
        const username = req.kauth?.grant?.access_token?.content?.preferred_username || 'Authenticated User';
        const tokenContent = req.kauth?.grant?.access_token?.content as any;
        const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;
        const clientRoles = tokenContent?.resource_access?.[CLIENT_ID!]?.roles || [];
        
        return res.status(200).json({ 
            message: `Hello, ${username}. You accessed a protected API route!`,
            token_payload_sample: { 
                username, 
                roles: clientRoles,
                sub: req.kauth?.grant?.access_token?.content?.sub,
            }
        });
    }

    /**
     * Parent adds a child (creates parent-child link)
     * Route: POST /api/auth/parent/add-child
     */
    public async addChild(req: Request, res: Response): Promise<Response> {
        try {
            const { childEmail, relationshipType } = req.body;
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId || !childEmail || !relationshipType) {
                return res.status(400).json({ message: 'Missing required fields: childEmail and relationshipType are required' });
            }

            // Validate relationship type
            const validRelationships = ['mother', 'father', 'guardian'];
            if (!validRelationships.includes(relationshipType.toLowerCase())) {
                return res.status(400).json({ 
                    message: 'Invalid relationship type. Must be one of: mother, father, guardian',
                    validTypes: validRelationships
                });
            }

            const parent = await userRepository.findByKeycloakId(keycloakId);
            if (!parent) {
                return res.status(404).json({ message: 'Parent not found' });
            }

            if (parent.role !== 'parent') {
                return res.status(403).json({ message: 'Only parents can add children' });
            }

            // Find student by email
            const student = await userRepository.findByEmail(childEmail);
            if (!student) {
                logger.warn(`Add child failed: Student not found`, {
                    parentEmail: parent.email,
                    childEmail
                });
                return res.status(404).json({ 
                    message: 'Student with this email not found. Please verify the email address.' 
                });
            }

            if (student.role !== 'student') {
                logger.warn(`Add child failed: Email is not a student`, {
                    parentEmail: parent.email,
                    providedEmail: childEmail,
                    actualRole: student.role
                });
                return res.status(400).json({ 
                    message: 'The provided email does not belong to a student.' 
                });
            }

            // Check if link already exists
            const existingLink = await parentChildLinkRepository.findByParentAndStudent(parent.id, student.id);
            if (existingLink) {
                return res.status(409).json({ 
                    message: 'This child is already linked to your account.',
                    status: existingLink.status
                });
            }

            // Create parent-child link
            const link = await parentChildLinkRepository.create({
                parentId: parent.id,
                studentId: student.id,
                studentEmail: student.email,
                relationshipType: relationshipType.toLowerCase(),
                status: 'pending'
            });

            logger.info(`Parent added child`, {
                parentEmail: parent.email,
                parentId: parent.id,
                studentEmail: student.email,
                studentId: student.id,
                linkId: link.id
            });

            // Create activity for the student to notify them of parent approval request
            try {
                await activityService.createParentApprovalActivity(
                    parent.id,
                    student.id,
                    link.id
                );
            } catch (activityError) {
                logger.error('Error creating parent approval activity:', activityError);
                // Don't fail the link creation if activity creation fails
            }

            return res.status(201).json({
                message: 'Child added successfully. Awaiting approval from student first, then HOD.',
                link: {
                    id: link.id,
                    studentEmail: link.studentEmail,
                    relationshipType: link.relationshipType,
                    status: link.status,
                    createdAt: link.createdAt
                }
            });

        } catch (error) {
            logger.error('Error adding child:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Parent views their children and link statuses
     * Route: GET /api/auth/parent/my-children
     */
    public async getMyChildrenLinks(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const parent = await userRepository.findByKeycloakId(keycloakId);
            if (!parent) {
                return res.status(404).json({ message: 'Parent not found' });
            }

            if (parent.role !== 'parent') {
                return res.status(403).json({ message: 'Only parents can access this endpoint' });
            }

            // Get all links for this parent
            const links = await parentChildLinkRepository.findByParentId(parent.id);

            const linksWithDetails = links.map(link => ({
                id: link.id,
                studentEmail: link.studentEmail,
                studentName: link.student?.fullname,
                relationshipType: link.relationshipType,
                status: link.status,
                isHodApproved: link.isHodApproved,
                isStudentApproved: link.isStudentApproved,
                isRejected: link.isRejected,
                rejectionReason: link.rejectionReason,
                createdAt: link.createdAt,
                hodApprovedAt: link.hodApprovedAt,
                studentApprovedAt: link.studentApprovedAt
            }));

            return res.status(200).json({
                count: linksWithDetails.length,
                children: linksWithDetails
            });

        } catch (error) {
            logger.error('Error fetching children links:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Parent removes a child link
     * Route: DELETE /api/auth/parent/remove-child/:linkId
     */
    public async removeChild(req: Request, res: Response): Promise<Response> {
        try {
            const { linkId } = req.params;
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const parent = await userRepository.findByKeycloakId(keycloakId);
            if (!parent) {
                return res.status(404).json({ message: 'Parent not found' });
            }

            const link = await parentChildLinkRepository.findById(String(linkId));
            if (!link) {
                return res.status(404).json({ message: 'Link not found' });
            }

            if (link.parentId !== parent.id) {
                return res.status(403).json({ message: 'You can only remove your own children' });
            }

            await parentChildLinkRepository.delete(String(linkId));

            logger.info(`Parent removed child link`, {
                parentEmail: parent.email,
                linkId,
                studentEmail: link.studentEmail
            });

            return res.status(200).json({
                message: 'Child link removed successfully'
            });

        } catch (error) {
            logger.error('Error removing child:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get pending parent link approvals for student
     * Route: GET /api/auth/parent-approvals/pending
     */
    public async getPendingParentApprovals(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const student = await userRepository.findByKeycloakId(keycloakId);

            if (!student) {
                return res.status(404).json({ message: 'Student not found' });
            }

            if (student.role !== 'student') {
                return res.status(403).json({ message: 'Only students can approve parents' });
            }

            // Find parent links that are pending student approval (no HOD approval required yet)
            const pendingLinks = await parentChildLinkRepository.findPendingForStudent(student.id);

            const pendingParents = pendingLinks.map(link => ({
                linkId: link.id,
                parentId: link.parent?.id,
                parentEmail: link.parent?.email,
                parentName: link.parent?.fullname,
                parentMobile: link.parent?.mobileNumber,
                relationshipType: link.relationshipType,
                createdAt: link.createdAt
            }));

            return res.status(200).json({
                count: pendingParents.length,
                pendingParents
            });

        } catch (error) {
            logger.error('Error fetching pending parent approvals:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get all parent link history for student (pending, approved, rejected)
     * Route: GET /api/auth/parent-approvals/history
     */
    public async getParentApprovalHistory(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const student = await userRepository.findByKeycloakId(keycloakId);

            if (!student) {
                return res.status(404).json({ message: 'Student not found' });
            }

            if (student.role !== 'student') {
                return res.status(403).json({ message: 'Only students can view parent link history' });
            }

            // Get all links for this student (pending, approved, rejected)
            const allLinks = await parentChildLinkRepository.findAllByStudentId(student.id);

            const linkHistory = allLinks.map(link => ({
                linkId: link.id,
                parentId: link.parent?.id,
                parentEmail: link.parent?.email,
                parentName: link.parent?.fullname,
                parentMobile: link.parent?.mobileNumber,
                relationshipType: link.relationshipType,
                status: link.status,
                isStudentApproved: link.isStudentApproved,
                isHodApproved: link.isHodApproved,
                isRejected: link.isRejected,
                rejectedBy: link.rejectedBy,
                rejectionReason: link.rejectionReason,
                createdAt: link.createdAt,
                studentApprovedAt: link.studentApprovedAt,
                hodApprovedAt: link.hodApprovedAt,
                rejectedAt: link.rejectedAt
            }));

            // Categorize links
            const pending = linkHistory.filter(l => l.status === 'pending');
            const studentApproved = linkHistory.filter(l => l.status === 'student_approved');
            const fullyApproved = linkHistory.filter(l => l.status === 'fully_approved');
            const rejected = linkHistory.filter(l => l.status === 'rejected');

            return res.status(200).json({
                total: linkHistory.length,
                summary: {
                    pending: pending.length,
                    studentApproved: studentApproved.length,
                    fullyApproved: fullyApproved.length,
                    rejected: rejected.length
                },
                links: {
                    pending,
                    studentApproved,
                    fullyApproved,
                    rejected
                },
                allLinks: linkHistory
            });

        } catch (error) {
            logger.error('Error fetching parent approval history:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Student approves parent link
     * Route: POST /api/auth/parent-approvals/approve/:linkId
     */
    public async approveParentByStudent(req: Request, res: Response): Promise<Response> {
        try {
            const { linkId } = req.params;
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const student = await userRepository.findByKeycloakId(keycloakId);
            if (!student) {
                return res.status(404).json({ message: 'Student not found' });
            }

            if (student.role !== 'student') {
                return res.status(403).json({ message: 'Only students can approve parents' });
            }

            const link = await parentChildLinkRepository.findById(String(linkId));
            if (!link) {
                return res.status(404).json({ message: 'Link not found' });
            }

            if (link.studentId !== student.id) {
                return res.status(403).json({ message: 'You can only approve links to your own account' });
            }

            if (link.isStudentApproved) {
                return res.status(400).json({ message: 'Link is already approved by you' });
            }

            if (link.isRejected) {
                return res.status(400).json({ message: 'This link was rejected' });
            }

            // Approve link (student approves first)
            const updatedLink = await parentChildLinkRepository.studentApprove(String(linkId));

            logger.info('Parent link approved by student', {
                studentEmail: student.email,
                studentId: student.id,
                parentEmail: link.parent?.email,
                linkId: link.id
            });

            return res.status(200).json({
                message: `Parent link approved by you. Now awaiting HOD approval.`,
                link: {
                    id: updatedLink?.id,
                    status: updatedLink?.status,
                    studentApprovedAt: updatedLink?.studentApprovedAt
                }
            });

        } catch (error) {
            logger.error('Error approving parent by student:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Student rejects parent link
     * Route: POST /api/auth/parent-approvals/reject/:linkId
     */
    public async rejectParentByStudent(req: Request, res: Response): Promise<Response> {
        try {
            const { linkId } = req.params;
            const { reason } = req.body;
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const student = await userRepository.findByKeycloakId(keycloakId);
            if (!student) {
                return res.status(404).json({ message: 'Student not found' });
            }

            if (student.role !== 'student') {
                return res.status(403).json({ message: 'Only students can reject parents' });
            }

            const link = await parentChildLinkRepository.findById(String(linkId));
            if (!link) {
                return res.status(404).json({ message: 'Link not found' });
            }

            if (link.studentId !== student.id) {
                return res.status(403).json({ message: 'You can only reject links to your own account' });
            }

            if (link.isStudentApproved) {
                return res.status(400).json({ message: 'Cannot reject an already approved link' });
            }

            if (link.isRejected) {
                return res.status(400).json({ message: 'This link is already rejected' });
            }

            // Reject link
            await parentChildLinkRepository.reject(String(linkId), student.keycloakId, reason || 'Rejected by student');

            logger.info('Parent link rejected by student', {
                studentEmail: student.email,
                studentId: student.id,
                parentEmail: link.parent?.email,
                linkId: link.id,
                reason: reason || 'No reason provided'
            });

            return res.status(200).json({
                message: `Parent link rejected successfully`,
                reason: reason || 'No reason provided'
            });

        } catch (error) {
            logger.error('Error rejecting parent link by student:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * HOD approves parent-child link (only after student approval)
     * Route: POST /api/auth/parent-links/approve/:linkId
     */
    public async approveParentLinkByHod(req: Request, res: Response): Promise<Response> {
        try {
            const { linkId } = req.params;
            const { keycloakId, roles: approverRoles } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            if (!approverRoles.includes('hod')) {
                return res.status(403).json({ message: 'Only HOD can approve parent links' });
            }

            const hod = await userRepository.findByKeycloakId(keycloakId);
            if (!hod) {
                return res.status(404).json({ message: 'HOD not found' });
            }

            const link = await parentChildLinkRepository.findById(String(linkId));
            if (!link) {
                return res.status(404).json({ message: 'Link not found' });
            }

            // Verify student is in HOD's department
            const student = link.student;
            if (!student ||
                student.universityId !== hod.universityId ||
                student.collegeId !== hod.collegeId ||
                student.departmentId !== hod.departmentId) {
                return res.status(403).json({ 
                    message: 'You can only approve links for students in your department' 
                });
            }

            // Check if student has approved first
            if (!link.isStudentApproved) {
                return res.status(400).json({ 
                    message: 'Student must approve this link first before HOD can approve' 
                });
            }

            if (link.isHodApproved) {
                return res.status(400).json({ message: 'Link is already approved by HOD' });
            }

            if (link.isRejected) {
                return res.status(400).json({ message: 'This link was rejected' });
            }

            // Approve link
            const updatedLink = await parentChildLinkRepository.hodApprove(String(linkId), keycloakId);

            logger.info('Parent link approved by HOD', {
                hodEmail: hod.email,
                hodId: hod.id,
                parentEmail: link.parent?.email,
                studentEmail: link.student?.email,
                linkId: link.id
            });

            return res.status(200).json({
                message: `Parent link fully approved. Parent can now access student data.`,
                link: {
                    id: updatedLink?.id,
                    status: updatedLink?.status,
                    hodApprovedAt: updatedLink?.hodApprovedAt
                }
            });

        } catch (error) {
            logger.error('Error approving parent link by HOD:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * HOD rejects parent-child link
     * Route: POST /api/auth/parent-links/reject/:linkId
     */
    public async rejectParentLinkByHod(req: Request, res: Response): Promise<Response> {
        try {
            const { linkId } = req.params;
            const { reason } = req.body;
            const { keycloakId, roles: approverRoles } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            if (!approverRoles.includes('hod')) {
                return res.status(403).json({ message: 'Only HOD can reject parent links' });
            }

            const hod = await userRepository.findByKeycloakId(keycloakId);
            if (!hod) {
                return res.status(404).json({ message: 'HOD not found' });
            }

            const link = await parentChildLinkRepository.findById(String(linkId));
            if (!link) {
                return res.status(404).json({ message: 'Link not found' });
            }

            // Verify student is in HOD's department
            const student = link.student;
            if (!student ||
                student.universityId !== hod.universityId ||
                student.collegeId !== hod.collegeId ||
                student.departmentId !== hod.departmentId) {
                return res.status(403).json({ 
                    message: 'You can only reject links for students in your department' 
                });
            }

            if (link.isHodApproved && link.isStudentApproved) {
                return res.status(400).json({ message: 'Cannot reject a fully approved link' });
            }

            if (link.isRejected) {
                return res.status(400).json({ message: 'This link is already rejected' });
            }

            // Reject link
            await parentChildLinkRepository.reject(String(linkId), keycloakId, reason || 'Rejected by HOD');

            logger.info('Parent link rejected by HOD', {
                hodEmail: hod.email,
                hodId: hod.id,
                parentEmail: link.parent?.email,
                studentEmail: link.student?.email,
                linkId: link.id,
                reason: reason || 'No reason provided'
            });

            return res.status(200).json({
                message: `Parent link rejected successfully`,
                reason: reason || 'No reason provided'
            });

        } catch (error) {
            logger.error('Error rejecting parent link by HOD:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get pending approvals for the current user based on their role
     * Route: GET /api/approvals/pending
     */
    public async getPendingApprovals(req: Request, res: Response): Promise<Response> {
        try {
            const { keycloakId, roles: approverRoles } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            // Get pagination and search parameters
            const page = req.query.page ? parseInt(req.query.page as string) : undefined;
            const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
            const searchTerm = req.query.search as string | undefined;

            // Get approver's details from database
            const approver = await userRepository.findByKeycloakId(keycloakId);

            if (!approver) {
                return res.status(404).json({ message: 'Approver not found in database' });
            }

            // Determine which users this approver can approve based on hierarchy
            let pendingUsers = [];
            let total = 0;

            if (approverRoles.includes('super_admin')) {
                // Super admin approves university admins
                const result = await userRepository.findPendingApprovalsByRole('university_admin');
                pendingUsers = Array.isArray(result) ? result : result.users || [];
                total = Array.isArray(result) ? result.length : result.total || 0;
            } else if (approverRoles.includes('university_admin')) {
                // University admin approves college admins in their university
                const result = await userRepository.findPendingApprovalsByRole('college_admin', {
                    universityId: approver.universityId
                });
                pendingUsers = Array.isArray(result) ? result : result.users || [];
                total = Array.isArray(result) ? result.length : result.total || 0;
            } else if (approverRoles.includes('college_admin')) {
                // College admin approves HODs in their college
                const result = await userRepository.findPendingApprovalsByRole('hod', {
                    universityId: approver.universityId,
                    collegeId: approver.collegeId
                }, page, limit, searchTerm);
                
                pendingUsers = Array.isArray(result) ? result : result.users || [];
                total = Array.isArray(result) ? result.length : result.total || 0;
                
                // Remove sensitive data before sending
                const sanitizedUsers = pendingUsers.map(user => ({
                    id: user.id,
                    email: user.email,
                    fullname: user.fullname,
                    mobileNumber: user.mobileNumber,
                    role: user.role,
                    universityId: user.universityId,
                    collegeId: user.collegeId,
                    departmentId: user.departmentId,
                    year: user.year,
                    createdAt: user.createdAt
                }));

                const response: any = {
                    count: sanitizedUsers.length,
                    pendingApprovals: sanitizedUsers
                };

                // Add pagination metadata if pagination was requested
                if (page && limit) {
                    response.pagination = {
                        page,
                        limit,
                        total,
                        totalPages: Math.ceil(total / limit)
                    };
                }

                return res.status(200).json(response);
            } else if (approverRoles.includes('hod')) {
                // HOD approves faculty and students in their department
                const result = await userRepository.findPendingApprovalsMultipleRoles(
                    ['faculty', 'student'],
                    {
                        universityId: approver.universityId,
                        collegeId: approver.collegeId,
                        departmentId: approver.departmentId
                    },
                    page,
                    limit,
                    searchTerm
                );

                pendingUsers = result.users;
                total = result.total;

                // Remove sensitive data before sending
                const sanitizedUsers = pendingUsers.map(user => ({
                    id: user.id,
                    email: user.email,
                    fullname: user.fullname,
                    mobileNumber: user.mobileNumber,
                    role: user.role,
                    universityId: user.universityId,
                    collegeId: user.collegeId,
                    departmentId: user.departmentId,
                    year: user.year,
                    createdAt: user.createdAt
                }));

                // Also get pending parent-child links for this department
                const pendingParentLinks = await parentChildLinkRepository.findPendingForHod(
                    approver.universityId!,
                    approver.collegeId!,
                    approver.departmentId!
                );

                // Add parent links to response
                const parentLinksInfo = pendingParentLinks.map(link => ({
                    linkId: link.id,
                    parentId: link.parent?.id,
                    parentEmail: link.parent?.email,
                    parentName: link.parent?.fullname,
                    relationshipType: link.relationshipType,
                    studentId: link.student?.id,
                    studentEmail: link.student?.email,
                    studentName: link.student?.fullname,
                    createdAt: link.createdAt,
                    type: 'parent_link'
                }));

                const response: any = {
                    count: sanitizedUsers.length,
                    pendingApprovals: sanitizedUsers,
                    parentLinksCount: parentLinksInfo.length,
                    pendingParentLinks: parentLinksInfo
                };

                // Add pagination metadata if pagination was requested
                if (page && limit) {
                    response.pagination = {
                        page,
                        limit,
                        total,
                        totalPages: Math.ceil(total / limit)
                    };
                }

                return res.status(200).json(response);
            } else {
                return res.status(403).json({ message: 'You do not have permission to approve users' });
            }

            // Remove sensitive data before sending
            const sanitizedUsers = pendingUsers.map(user => ({
                id: user.id,
                email: user.email,
                fullname: user.fullname,
                mobileNumber: user.mobileNumber,
                role: user.role,
                universityId: user.universityId,
                collegeId: user.collegeId,
                departmentId: user.departmentId,
                year: user.year,
                createdAt: user.createdAt
            }));

            return res.status(200).json({ 
                count: sanitizedUsers.length,
                pendingApprovals: sanitizedUsers 
            });

        } catch (error) {
            console.error('Error fetching pending approvals:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Approve a user registration
     * Route: POST /api/approvals/approve/:userId
     */
    public async approveUser(req: Request, res: Response): Promise<Response> {
        try {
            const { userId } = req.params;
            const { keycloakId: approverKeycloakId, roles: approverRoles } = getUserFromToken(req);

            if (!approverKeycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }
            
            // Get the user to be approved
            const userToApprove = await userRepository.findById(String(userId));
            if (!userToApprove) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (userToApprove.isApproved) {
                return res.status(400).json({ message: 'User is already approved' });
            }

            // Get approver details
            const approver = await userRepository.findByKeycloakId(approverKeycloakId);
            if (!approver) {
                return res.status(404).json({ message: 'Approver not found' });
            }

            // Verify approver has permission to approve this user
            let canApprove = false;

            if (approverRoles.includes('super_admin') && userToApprove.role === 'university_admin') {
                canApprove = true;
            } else if (approverRoles.includes('university_admin') && 
                       userToApprove.role === 'college_admin' &&
                       userToApprove.universityId === approver.universityId) {
                canApprove = true;
            } else if (approverRoles.includes('college_admin') && 
                       userToApprove.role === 'hod' &&
                       userToApprove.universityId === approver.universityId &&
                       userToApprove.collegeId === approver.collegeId) {
                canApprove = true;
            } else if (approverRoles.includes('hod') && 
                       (userToApprove.role === 'faculty' || userToApprove.role === 'student') &&
                       userToApprove.universityId === approver.universityId &&
                       userToApprove.collegeId === approver.collegeId &&
                       userToApprove.departmentId === approver.departmentId) {
                canApprove = true;
            }

            if (!canApprove) {
                logger.warn(`Approval denied: Insufficient permissions`, {
                    approver: approver.email,
                    approverRole: approver.role,
                    targetUser: userToApprove.email,
                    targetRole: userToApprove.role
                });
                return res.status(403).json({ message: 'You do not have permission to approve this user' });
            }

            // Update user in database
            const updatedUser = await userRepository.approve(String(userId), approverKeycloakId);

            // Enable user in Keycloak (for login access)
            await keycloakAdminService.enableUser(userToApprove.keycloakId);

            logger.info(`User approved successfully`, {
                approver: approver.email,
                approverRole: approver.role,
                approvedUser: updatedUser?.email,
                approvedUserRole: updatedUser?.role,
                userId: updatedUser?.id
            });

            return res.status(200).json({ 
                message: `User ${updatedUser?.email} approved successfully`,
                user: {
                    id: updatedUser?.id,
                    email: updatedUser?.email,
                    role: updatedUser?.role,
                    approvedAt: updatedUser?.approvedAt
                }
            });

        } catch (error) {
            logger.error('Error approving user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Reject a user registration
     * Route: POST /api/approvals/reject/:userId
     */
    public async rejectUser(req: Request, res: Response): Promise<Response> {
        try {
            const { userId } = req.params;
            const { reason } = req.body;
            const { keycloakId: approverKeycloakId, roles: approverRoles } = getUserFromToken(req);

            if (!approverKeycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }
            
            const userToReject = await userRepository.findById(String(userId));
            if (!userToReject) {
                return res.status(404).json({ message: 'User not found' });
            }

            if (userToReject.isApproved) {
                return res.status(400).json({ message: 'Cannot reject an already approved user' });
            }

            // Get approver details for permission check
            const approver = await userRepository.findByKeycloakId(approverKeycloakId);
            if (!approver) {
                return res.status(404).json({ message: 'Approver not found' });
            }

            // Same permission check as approve
            let canReject = false;
            if (approverRoles.includes('super_admin') && userToReject.role === 'university_admin') {
                canReject = true;
            } else if (approverRoles.includes('university_admin') && 
                       userToReject.role === 'college_admin' &&
                       userToReject.universityId === approver.universityId) {
                canReject = true;
            } else if (approverRoles.includes('college_admin') && 
                       userToReject.role === 'hod' &&
                       userToReject.universityId === approver.universityId &&
                       userToReject.collegeId === approver.collegeId) {
                canReject = true;
            } else if (approverRoles.includes('hod') && 
                       (userToReject.role === 'faculty' || userToReject.role === 'student') &&
                       userToReject.universityId === approver.universityId &&
                       userToReject.collegeId === approver.collegeId &&
                       userToReject.departmentId === approver.departmentId) {
                canReject = true;
            }

            if (!canReject) {
                logger.warn(`Rejection denied: Insufficient permissions`, {
                    rejector: approver.email,
                    rejectorRole: approver.role,
                    targetUser: userToReject.email,
                    targetRole: userToReject.role
                });
                return res.status(403).json({ message: 'You do not have permission to reject this user' });
            }

            // Mark as rejected with reason (database level only)
            await userRepository.reject(String(userId), approverKeycloakId, reason);

            // Note: Keycloak user remains enabled but database isActive=false prevents access
            // This allows potential re-approval without recreating Keycloak user

            logger.info(`User rejected successfully (database level)`, {
                rejector: approver.email,
                rejectorRole: approver.role,
                rejectedUser: userToReject.email,
                rejectedUserRole: userToReject.role,
                reason: reason || 'No reason provided'
            });

            return res.status(200).json({ 
                message: `User ${userToReject.email} rejected successfully`,
                reason: reason || 'No reason provided'
            });

        } catch (error) {
            logger.error('Error rejecting user:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}