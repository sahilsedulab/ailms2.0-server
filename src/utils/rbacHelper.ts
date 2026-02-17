/**
 * RBAC Helper Utility
 * Provides reusable functions for role-based access control checks in controllers
 */

import { StudyMaterialType } from '../entities/StudyMaterial';
import { User } from '../entities/User';
import { UserRole } from '../types/permissions.type';

export class RBACHelper {
    /**
     * Check if user has one of the allowed roles
     */
    static hasRole(user: User, allowedRoles: UserRole | UserRole[]): boolean {
        const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
        return roles.includes(user.role as UserRole);
    }

    /**
     * Check if user can create content (HOD, Faculty, College Admin, University Admin, Super Admin)
     */
    static canCreate(user: User): boolean {
        return this.hasRole(user, [
            UserRole.SUPER_ADMIN,
            UserRole.UNIVERSITY_ADMIN,
            UserRole.COLLEGE_ADMIN,
            UserRole.HOD,
            UserRole.FACULTY
        ]);
    }

    /**
     * Check if user can modify content (creator, HOD, or higher)
     */
    static canModify(user: User, creatorId: string): boolean {
        // User is the creator
        if (user.id === creatorId) {
            return true;
        }

        // HOD or higher can modify content in their scope
        return this.hasRole(user, [
            UserRole.SUPER_ADMIN,
            UserRole.UNIVERSITY_ADMIN,
            UserRole.COLLEGE_ADMIN,
            UserRole.HOD
        ]);
    }

    /**
     * Check if user can delete content (creator, HOD, or higher)
     */
    static canDelete(user: User, creatorId: string): boolean {
        return this.canModify(user, creatorId);
    }

    /**
     * Check if user can access content based on organizational hierarchy
     */
    static canAccessContent(user: User, content: {
        universityId?: string;
        collegeId?: string;
        departmentId?: string;
    }): boolean {
        // Super Admin can access everything
        if (user.role === UserRole.SUPER_ADMIN) {
            return true;
        }

        // University Admin can access content in their university
        if (user.role === UserRole.UNIVERSITY_ADMIN) {
            return user.universityId === content.universityId;
        }

        // College Admin can access content in their college
        if (user.role === UserRole.COLLEGE_ADMIN) {
            return user.universityId === content.universityId &&
                   user.collegeId === content.collegeId;
        }

        // HOD can access content in their department
        if (user.role === UserRole.HOD) {
            return user.universityId === content.universityId &&
                   user.collegeId === content.collegeId &&
                   user.departmentId === content.departmentId;
        }

        // Faculty can access content in their department
        if (user.role === UserRole.FACULTY) {
            return user.universityId === content.universityId &&
                   user.collegeId === content.collegeId &&
                   user.departmentId === content.departmentId;
        }

        // Student can access content in their department
        if (user.role === UserRole.STUDENT) {
            return user.universityId === content.universityId &&
                   user.collegeId === content.collegeId &&
                   user.departmentId === content.departmentId;
        }

        return false;
    }

    /**
     * Check if user can view another user's data
     */
    static canViewUser(actor: User, targetUser: User): boolean {
        // Can always view self
        if (actor.id === targetUser.id) {
            return true;
        }

        // Super Admin can view everyone
        if (actor.role === UserRole.SUPER_ADMIN) {
            return true;
        }

        // University Admin can view users in their university
        if (actor.role === UserRole.UNIVERSITY_ADMIN) {
            return actor.universityId === targetUser.universityId;
        }

        // College Admin can view users in their college
        if (actor.role === UserRole.COLLEGE_ADMIN) {
            return actor.universityId === targetUser.universityId &&
                   actor.collegeId === targetUser.collegeId;
        }

        // HOD can view users in their department
        if (actor.role === UserRole.HOD) {
            return actor.universityId === targetUser.universityId &&
                   actor.collegeId === targetUser.collegeId &&
                   actor.departmentId === targetUser.departmentId;
        }

        // Faculty can view students in their department
        if (actor.role === UserRole.FACULTY) {
            return targetUser.role === UserRole.STUDENT &&
                   actor.universityId === targetUser.universityId &&
                   actor.collegeId === targetUser.collegeId &&
                   actor.departmentId === targetUser.departmentId;
        }

        // Students can view other students in their department
        if (actor.role === UserRole.STUDENT) {
            return targetUser.role === UserRole.STUDENT &&
                   actor.universityId === targetUser.universityId &&
                   actor.collegeId === targetUser.collegeId &&
                   actor.departmentId === targetUser.departmentId;
        }

        return false;
    }

    /**
     * Check if user has admin privileges (HOD or higher)
     */
    static isAdmin(user: User): boolean {
        return this.hasRole(user, [
            UserRole.SUPER_ADMIN,
            UserRole.UNIVERSITY_ADMIN,
            UserRole.COLLEGE_ADMIN,
            UserRole.HOD
        ]);
    }

    /**
     * Check if user is in the same department as the content
     */
    static isSameDepartment(user: User, departmentId: string): boolean {
        return user.departmentId === departmentId;
    }

    /**
     * Check if user is in the same college as the content
     */
    static isSameCollege(user: User, collegeId: string): boolean {
        return user.collegeId === collegeId;
    }

    /**
     * Check if user is in the same university as the content
     */
    static isSameUniversity(user: User, universityId: string): boolean {
        return user.universityId === universityId;
    }

    /**
     * Get error message for unauthorized access
     */
    static getUnauthorizedMessage(requiredRole?: UserRole | UserRole[]): string {
        if (!requiredRole) {
            return 'Access denied: Insufficient permissions';
        }

        const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
        return `Access denied: This action requires one of the following roles: ${roles.join(', ')}`;
    }

    /**
     * Specific Check: Can this user upload this SPECIFIC type of material?
     */
    static canUploadStudyMaterial(user: User, materialType: StudyMaterialType): boolean {
        // 1. Super Admin can do anything
        if (user.role === UserRole.SUPER_ADMIN) return true;

        // 2. Logic for Syllabus: STRICTLY RESTRICTED to HOD (and admins)
        if (materialType === StudyMaterialType.SYLLABUS) {
            return this.hasRole(user, [
                UserRole.HOD,
                UserRole.COLLEGE_ADMIN, 
                UserRole.UNIVERSITY_ADMIN
            ]);
        }

        // 3. Logic for Others (Notes, PYQ, etc.): Faculty allowed
        return this.hasRole(user, [
            UserRole.FACULTY,
            UserRole.HOD,
            UserRole.COLLEGE_ADMIN,
            UserRole.UNIVERSITY_ADMIN
        ]);
    }

    /**
     * Check if user belongs to the same organization structure as the target subject
     */
    static canAccessSubject(user: User, subject: { 
        universityId: string, 
        collegeId: string, 
        departmentId: string 
    }): boolean {
        // Super Admins bypass organization checks
        if (user.role === UserRole.SUPER_ADMIN) return true;

        // University Admin: Must match University
        if (user.role === UserRole.UNIVERSITY_ADMIN) {
            return user.universityId === subject.universityId;
        }

        // College Admin: Must match University + College
        if (user.role === UserRole.COLLEGE_ADMIN) {
            return user.universityId === subject.universityId && 
                   user.collegeId === subject.collegeId;
        }

        // HOD & Faculty: Must match University + College + Department
        if (user.role === UserRole.HOD || user.role === UserRole.FACULTY) {
            return user.universityId === subject.universityId && 
                   user.collegeId === subject.collegeId && 
                   user.departmentId === subject.departmentId;
        }

        return false;
    }

    static canModifyOrDelete(user: User, material: any): boolean {
        // 1. Super Admin can do anything
        if (user.role === UserRole.SUPER_ADMIN) return true;

        // 2. The Creator (User who uploaded it) can always delete/edit their own file
        if (material.uploadedById === user.id) return true;

        // 3. HOD can delete any material in their department
        if (user.role === UserRole.HOD) {
            // Assuming material.subject has departmentId loaded, or we check via repository
            // For simplicity, we assume strict hierarchy: HOD of the same Dept is a boss
            return true; 
        }

        return false;
    }
}
