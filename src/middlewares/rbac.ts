import { Request, Response, NextFunction } from 'express';
import * as KeycloakModule from 'keycloak-connect';
import { UserRepository } from '../repositories/UserRepository';
import { PermissionService } from '../services/PermissionService';
import { CRUDAction, ActivationAction, ApprovalAction } from '../types/permissions.type';

type KeycloakInstance = KeycloakModule.Keycloak;

const userRepository = new UserRepository();
const permissionService = new PermissionService();

/**
 * Authentication middleware - Verifies JWT token exists and is valid
 * Use this for routes that require authentication but no specific role
 */
export const authenticate = (keycloak: KeycloakInstance) => {
    return [
        keycloak.protect(),
        (req: Request, res: Response, next: NextFunction): void => {
            try {
                // Uncomment below for debugging authentication
                // if (req.kauth?.grant?.access_token) {
                //     const tokenContent = req.kauth.grant.access_token.content as any;
                //     const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;
                //     const clientRoles = tokenContent?.resource_access?.[CLIENT_ID!]?.roles || [];
                //     console.log('=== Authentication Debug ===');
                //     console.log('Path:', req.path);
                //     console.log('Method:', req.method);
                //     console.log('User:', tokenContent?.preferred_username);
                //     console.log('Client Roles:', clientRoles);
                // }
                
                next();
            } catch (error) {
                console.error('Authentication middleware error:', error);
                next();
            }
        }
    ];
};

/**
 * RBAC Middleware - Role-Based Access Control
 * Checks if the authenticated user has the required role(s)
 * This combines authentication + authorization in one middleware
 */
export const checkRole = (keycloak: KeycloakInstance, allowedRoles: string | string[]) => {
    return [
        keycloak.protect(), // First verify token
        (req: Request, res: Response, next: NextFunction): void => {
            try {
                const tokenContent = req.kauth?.grant?.access_token?.content as any;
                const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;
                
                // Extract client roles from resource_access
                const userRoles = tokenContent?.resource_access?.[CLIENT_ID!]?.roles || [];
                
                // console.log('Extracted client roles:', userRoles);
                // console.log('Required roles:', allowedRoles);
                
                if (!userRoles || userRoles.length === 0) {
                    res.status(403).json({ message: 'Access denied: No roles found' });
                    return;
                }

                const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
                
                const hasRole = roles.some(role => userRoles.includes(role));
                
                if (!hasRole) {
                    res.status(403).json({ 
                        message: 'Access denied: Insufficient permissions',
                        required: roles,
                        current: userRoles
                    });
                    return;
                }

                next();
            } catch (error) {
                console.error('RBAC middleware error:', error);
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    ];
};

/**
 * Permission-based middleware - Checks if user can perform specific CRUD action
 * Use this for user management endpoints
 */
export const checkCRUDPermission = (keycloak: KeycloakInstance, action: CRUDAction) => {
    return [
        keycloak.protect(),
        async (req: Request, res: Response, next: NextFunction): Promise<void> => {
            try {
                const { keycloakId } = getUserFromToken(req);
                const targetUserId = req.params.userId || req.params.id;

                if (!keycloakId) {
                    res.status(401).json({ message: 'Unauthorized' });
                    return;
                }

                // Get actor (current user)
                const actor = await userRepository.findByKeycloakId(keycloakId);
                if (!actor) {
                    res.status(404).json({ message: 'Actor not found' });
                    return;
                }

                // For CREATE, check if role is in body
                if (action === CRUDAction.CREATE) {
                    const targetRole = req.body.role;
                    if (!targetRole) {
                        res.status(400).json({ message: 'Role is required' });
                        return;
                    }

                    const manageableRoles = permissionService.getManageableRoles(actor.role as any);
                    if (!manageableRoles.includes(targetRole)) {
                        res.status(403).json({ 
                            message: `You cannot create users with role: ${targetRole}` 
                        });
                        return;
                    }

                    next();
                    return;
                }

                // For other actions, get target user
                if (!targetUserId) {
                    res.status(400).json({ message: 'Target user ID is required' });
                    return;
                }

                const targetUser = await userRepository.findById(targetUserId as string);
                if (!targetUser) {
                    res.status(404).json({ message: 'Target user not found' });
                    return;
                }

                // Check permission
                const permissionCheck = permissionService.canPerformCRUD(actor, targetUser, action);
                if (!permissionCheck.allowed) {
                    res.status(403).json({ 
                        message: 'Permission denied',
                        reason: permissionCheck.reason 
                    });
                    return;
                }

                // Attach actor and target to request for use in controller
                req.actor = actor;
                req.targetUser = targetUser;

                next();
            } catch (error) {
                console.error('Permission check error:', error);
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    ];
};

/**
 * Activation permission middleware
 */
export const checkActivationPermission = (keycloak: KeycloakInstance, action: ActivationAction) => {
    return [
        keycloak.protect(),
        async (req: Request, res: Response, next: NextFunction): Promise<void> => {
            try {
                const { keycloakId } = getUserFromToken(req);
                const targetUserId = req.params.userId || req.params.id;

                if (!keycloakId || !targetUserId) {
                    res.status(400).json({ message: 'Missing required parameters' });
                    return;
                }

                const actor = await userRepository.findByKeycloakId(keycloakId);
                const targetUser = await userRepository.findById(targetUserId as string);

                if (!actor || !targetUser) {
                    res.status(404).json({ message: 'User not found' });
                    return;
                }

                const permissionCheck = permissionService.canPerformActivation(actor, targetUser, action);
                if (!permissionCheck.allowed) {
                    res.status(403).json({ 
                        message: 'Permission denied',
                        reason: permissionCheck.reason 
                    });
                    return;
                }

                req.actor = actor;
                req.targetUser = targetUser;

                next();
            } catch (error) {
                console.error('Activation permission check error:', error);
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    ];
};

/**
 * Approval permission middleware
 */
export const checkApprovalPermission = (keycloak: KeycloakInstance, action: ApprovalAction) => {
    return [
        keycloak.protect(),
        async (req: Request, res: Response, next: NextFunction): Promise<void> => {
            try {
                const { keycloakId } = getUserFromToken(req);
                const targetUserId = req.params.userId || req.params.id;

                if (!keycloakId || !targetUserId) {
                    res.status(400).json({ message: 'Missing required parameters' });
                    return;
                }

                const actor = await userRepository.findByKeycloakId(keycloakId);
                const targetUser = await userRepository.findById(targetUserId as string);

                if (!actor || !targetUser) {
                    res.status(404).json({ message: 'User not found' });
                    return;
                }

                const permissionCheck = permissionService.canPerformApproval(actor, targetUser, action);
                if (!permissionCheck.allowed) {
                    res.status(403).json({ 
                        message: 'Permission denied',
                        reason: permissionCheck.reason 
                    });
                    return;
                }

                req.actor = actor;
                req.targetUser = targetUser;

                next();
            } catch (error) {
                console.error('Approval permission check error:', error);
                res.status(500).json({ message: 'Internal server error' });
            }
        }
    ];
};

/**
 * Extract user information from Keycloak token
 */
export const getUserFromToken = (req: Request) => {
    const tokenContent = req.kauth?.grant?.access_token?.content as any;
    const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID;
    
    // Extract client roles from resource_access
    const clientRoles = tokenContent?.resource_access?.[CLIENT_ID!]?.roles || [];
    
    return {
        keycloakId: tokenContent?.sub,
        username: tokenContent?.preferred_username,
        roles: clientRoles,
        email: tokenContent?.email,
    };
};

/**
 * Middleware to attach user from database to request
 * Use this after authentication when you need the full user object
 */
export const attachUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { keycloakId } = getUserFromToken(req);
        
        if (!keycloakId) {
            res.status(401).json({ message: 'Unauthorized: No keycloak ID found' });
            return;
        }

        const user = await userRepository.findByKeycloakId(keycloakId);
        
        if (!user) {
            res.status(404).json({ message: 'User not found in database' });
            return;
        }

        // Attach user to request
        (req as any).user = user;
        
        next();
    } catch (error) {
        console.error('Error attaching user to request:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};
