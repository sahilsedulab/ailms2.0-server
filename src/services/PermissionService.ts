/**
 * Permission Service
 * Handles all permission checks and authorization logic
 */

import { User } from '../entities/User';
import { 
    UserRole, 
    CRUDAction, 
    ActivationAction, 
    ApprovalAction,
    PERMISSION_MATRIX,
    PermissionScope
} from '../types/permissions.type';

export class PermissionService {
    
    /**
     * Check if a user has permission to perform a CRUD action on a target user
     */
    public canPerformCRUD(
        actor: User,
        targetUser: User,
        action: CRUDAction
    ): { allowed: boolean; reason?: string } {
        const actorRole = actor.role as UserRole;
        const targetRole = targetUser.role as UserRole;

        // Find permission scope for this combination
        const scope = this.findPermissionScope(actorRole, targetRole);
        
        if (!scope) {
            return { allowed: false, reason: 'No permission scope found' };
        }

        // Check if action is allowed
        if (!scope.actions.crud.includes(action)) {
            return { allowed: false, reason: `${action} action not permitted for ${targetRole}` };
        }

        // Check constraints
        const constraintCheck = this.checkConstraints(actor, targetUser, scope);
        if (!constraintCheck.allowed) {
            return constraintCheck;
        }

        return { allowed: true };
    }

    /**
     * Check if a user can activate/deactivate another user
     */
    public canPerformActivation(
        actor: User,
        targetUser: User,
        action: ActivationAction
    ): { allowed: boolean; reason?: string } {
        const actorRole = actor.role as UserRole;
        const targetRole = targetUser.role as UserRole;

        const scope = this.findPermissionScope(actorRole, targetRole);
        
        if (!scope) {
            return { allowed: false, reason: 'No permission scope found' };
        }

        if (!scope.actions.activation.includes(action)) {
            return { allowed: false, reason: `${action} action not permitted for ${targetRole}` };
        }

        const constraintCheck = this.checkConstraints(actor, targetUser, scope);
        if (!constraintCheck.allowed) {
            return constraintCheck;
        }

        return { allowed: true };
    }

    /**
     * Check if a user can approve/reject another user
     */
    public canPerformApproval(
        actor: User,
        targetUser: User,
        action: ApprovalAction
    ): { allowed: boolean; reason?: string } {
        const actorRole = actor.role as UserRole;
        const targetRole = targetUser.role as UserRole;

        const scope = this.findPermissionScope(actorRole, targetRole);
        
        if (!scope) {
            return { allowed: false, reason: 'No permission scope found' };
        }

        if (!scope.actions.approval.includes(action)) {
            return { allowed: false, reason: `${action} action not permitted for ${targetRole}` };
        }

        const constraintCheck = this.checkConstraints(actor, targetUser, scope);
        if (!constraintCheck.allowed) {
            return constraintCheck;
        }

        return { allowed: true };
    }

    /**
     * Get all users that an actor can view
     */
    public getViewableRoles(actorRole: UserRole): UserRole[] {
        const permissions = PERMISSION_MATRIX[actorRole];
        return permissions
            .filter(scope => scope.actions.crud.includes(CRUDAction.READ))
            .map(scope => scope.targetRole);
    }

    /**
     * Get all users that an actor can manage (create/update)
     */
    public getManageableRoles(actorRole: UserRole): UserRole[] {
        const permissions = PERMISSION_MATRIX[actorRole];
        return permissions
            .filter(scope => 
                scope.actions.crud.includes(CRUDAction.CREATE) ||
                scope.actions.crud.includes(CRUDAction.UPDATE)
            )
            .map(scope => scope.targetRole);
    }

    /**
     * Get all users that an actor can delete
     */
    public getDeletableRoles(actorRole: UserRole): UserRole[] {
        const permissions = PERMISSION_MATRIX[actorRole];
        return permissions
            .filter(scope => scope.actions.crud.includes(CRUDAction.DELETE))
            .map(scope => scope.targetRole);
    }

    /**
     * Get all users that an actor can approve
     */
    public getApprovableRoles(actorRole: UserRole): UserRole[] {
        const permissions = PERMISSION_MATRIX[actorRole];
        return permissions
            .filter(scope => scope.actions.approval.includes(ApprovalAction.APPROVE))
            .map(scope => scope.targetRole);
    }

    /**
     * Build query filters based on actor's permissions and constraints
     */
    public buildQueryFilters(actor: User, targetRole: UserRole): Partial<User> {
        const actorRole = actor.role as UserRole;
        const scope = this.findPermissionScope(actorRole, targetRole);
        
        if (!scope || !scope.constraints) {
            return {};
        }

        const filters: Partial<User> = {};

        if (scope.constraints.sameUniversity && actor.universityId) {
            filters.universityId = actor.universityId;
        }

        if (scope.constraints.sameCollege && actor.collegeId) {
            filters.collegeId = actor.collegeId;
        }

        if (scope.constraints.sameDepartment && actor.departmentId) {
            filters.departmentId = actor.departmentId;
        }

        return filters;
    }

    /**
     * Check if actor can only access their own data for a given target role
     */
    public isOnlySelfAccess(actorRole: UserRole, targetRole: UserRole): boolean {
        const scope = this.findPermissionScope(actorRole, targetRole);
        return scope?.constraints?.onlySelf === true;
    }

    // Private helper methods

    private findPermissionScope(actorRole: UserRole, targetRole: UserRole): PermissionScope | undefined {
        const permissions = PERMISSION_MATRIX[actorRole];
        return permissions.find(scope => scope.targetRole === targetRole);
    }

    private checkConstraints(
        actor: User,
        targetUser: User,
        scope: PermissionScope
    ): { allowed: boolean; reason?: string } {
        if (!scope.constraints) {
            return { allowed: true };
        }

        // Check onlySelf constraint
        if (scope.constraints.onlySelf && actor.id !== targetUser.id) {
            return { allowed: false, reason: 'Can only access own profile' };
        }

        // Note: linkedToChild and linkedToParent constraints are handled in controllers
        // where we have access to ParentChildLinkRepository to check approved links
        // These constraints are defined in the permission matrix but checked separately

        // Check sameUniversity constraint
        if (scope.constraints.sameUniversity) {
            if (!actor.universityId || actor.universityId !== targetUser.universityId) {
                return { allowed: false, reason: 'Target user must be in same university' };
            }
        }

        // Check sameCollege constraint
        if (scope.constraints.sameCollege) {
            if (!actor.collegeId || actor.collegeId !== targetUser.collegeId) {
                return { allowed: false, reason: 'Target user must be in same college' };
            }
        }

        // Check sameDepartment constraint
        if (scope.constraints.sameDepartment) {
            if (!actor.departmentId || actor.departmentId !== targetUser.departmentId) {
                return { allowed: false, reason: 'Target user must be in same department' };
            }
        }

        return { allowed: true };
    }
}
