/**
 * Permission System Types
 * Defines all permissions, scopes, and access rules for the LMS platform
 */

export enum UserRole {
    SUPER_ADMIN = 'super_admin',
    UNIVERSITY_ADMIN = 'university_admin',
    COLLEGE_ADMIN = 'college_admin',
    HOD = 'hod',
    FACULTY = 'faculty',
    STUDENT = 'student',
    PARENT = 'parent'
}

export enum CRUDAction {
    CREATE = 'create',
    READ = 'read',
    UPDATE = 'update',
    DELETE = 'delete'
}

export enum ActivationAction {
    ACTIVATE = 'activate',
    DEACTIVATE = 'deactivate'
}

export enum ApprovalAction {
    APPROVE = 'approve',
    REJECT = 'reject'
}

/**
 * Permission scope defines what a role can do to another role
 */
export interface PermissionScope {
    targetRole: UserRole;
    actions: {
        crud: CRUDAction[];
        activation: ActivationAction[];
        approval: ApprovalAction[];
    };
    constraints?: {
        sameUniversity?: boolean;
        sameCollege?: boolean;
        sameDepartment?: boolean;
        onlySelf?: boolean;
        //Relationship constraints 
        linkedToChild ?: boolean;
        linkedToParent ?: boolean;
    };
}

/**
 * Complete permission matrix for all roles
 */
export const PERMISSION_MATRIX: Record<UserRole, PermissionScope[]> = {
    [UserRole.SUPER_ADMIN]: [
        {
            targetRole: UserRole.SUPER_ADMIN,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE, CRUDAction.DELETE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: []
            },
            constraints : {onlySelf : true}
        },
        {
            targetRole: UserRole.UNIVERSITY_ADMIN,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE, CRUDAction.DELETE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: [ApprovalAction.APPROVE, ApprovalAction.REJECT]
            }
        },
        {
            targetRole: UserRole.COLLEGE_ADMIN,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE, CRUDAction.DELETE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: []
            }
        },
        {
            targetRole: UserRole.HOD,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE, CRUDAction.DELETE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: []
            }
        },
        {
            targetRole: UserRole.FACULTY,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE, CRUDAction.DELETE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: []
            }
        },
        {
            targetRole: UserRole.STUDENT,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE, CRUDAction.DELETE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: []
            }
        },
        {
            targetRole : UserRole.PARENT,
            actions :{
                crud : [CRUDAction.CREATE , CRUDAction.READ , CRUDAction.UPDATE , CRUDAction.DELETE],
                activation : [ActivationAction.ACTIVATE , ActivationAction.DEACTIVATE],
                approval : []
            }
        }
    ],

    [UserRole.UNIVERSITY_ADMIN]: [
        {
            targetRole: UserRole.UNIVERSITY_ADMIN,
            actions: {
                crud: [CRUDAction.READ, CRUDAction.UPDATE],
                activation: [],
                approval: []
            },
            constraints: { onlySelf: true }
        },
        {
            targetRole: UserRole.COLLEGE_ADMIN,
            actions: {
                crud: [CRUDAction.CREATE, CRUDAction.READ, CRUDAction.UPDATE],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: [ApprovalAction.APPROVE, ApprovalAction.REJECT]
            },
            constraints: { sameUniversity: true }
        },
        {
            targetRole: UserRole.HOD,
            actions: {
                crud: [CRUDAction.READ],
                activation: [],
                approval: []
            },
            constraints: { sameUniversity: true }
        },
        {
            targetRole: UserRole.FACULTY,
            actions: {
                crud: [CRUDAction.READ],
                activation: [],
                approval: []
            },
            constraints: { sameUniversity: true }
        },
        {
            targetRole: UserRole.STUDENT,
            actions: {
                crud: [CRUDAction.READ],
                activation: [],
                approval: []
            },
            constraints: { sameUniversity: true }
        },
        {
            targetRole : UserRole.PARENT,
            actions :{
                crud : [CRUDAction.READ],
                activation : [],
                approval : []
            },
            constraints : {sameUniversity : true}
        }
    ],

    [UserRole.COLLEGE_ADMIN]: [
        {
            targetRole: UserRole.COLLEGE_ADMIN,
            actions: {
                crud: [CRUDAction.READ, CRUDAction.UPDATE],
                activation: [],
                approval: []
            },
            constraints: { onlySelf: true }
        },
        {
            targetRole: UserRole.HOD,
            actions: {
                crud: [CRUDAction.READ],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: [ApprovalAction.APPROVE, ApprovalAction.REJECT]
            },
            constraints: { sameUniversity: true, sameCollege: true }
        },
        {
            targetRole: UserRole.FACULTY,
            actions: {
                crud: [CRUDAction.READ],
                activation: [],
                approval: []
            },
            constraints: { sameUniversity: true, sameCollege: true }
        },
        {
            targetRole: UserRole.STUDENT,
            actions: {
                crud: [CRUDAction.READ],
                activation: [],
                approval: []
            },
            constraints: { sameUniversity: true, sameCollege: true }
        },
        {
            targetRole : UserRole.PARENT,
            actions :{
                crud : [CRUDAction.READ],
                activation : [],
                approval : []
            },
            constraints : {sameUniversity : true , sameCollege : true}
        }
    ],

    [UserRole.HOD]: [
        {
            targetRole: UserRole.HOD,
            actions: {
                crud: [CRUDAction.READ, CRUDAction.UPDATE],
                activation: [],
                approval: []
            },
            constraints: { onlySelf: true }
        },
        {
            targetRole: UserRole.FACULTY,
            actions: {
                crud: [CRUDAction.READ],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: [ApprovalAction.APPROVE, ApprovalAction.REJECT]
            },
            constraints: { sameUniversity: true, sameCollege: true, sameDepartment: true }
        },
        {
            targetRole: UserRole.STUDENT,
            actions: {
                crud: [CRUDAction.READ],
                activation: [ActivationAction.ACTIVATE, ActivationAction.DEACTIVATE],
                approval: [ApprovalAction.APPROVE, ApprovalAction.REJECT]
            },
            constraints: { sameUniversity: true, sameCollege: true, sameDepartment: true }
        },
        {
            targetRole : UserRole.PARENT,
            actions :{
                crud : [CRUDAction.READ],
                activation : [],
                approval : [ApprovalAction.APPROVE , ApprovalAction.REJECT]
            },
            constraints : {sameUniversity : true , sameCollege : true , sameDepartment : true}
        }
    ],

    [UserRole.FACULTY]: [
        {
            targetRole: UserRole.FACULTY,
            actions: {
                crud: [CRUDAction.READ, CRUDAction.UPDATE],
                activation: [],
                approval: []
            },
            constraints: { onlySelf: true }
        },
        {
            targetRole: UserRole.STUDENT,
            actions: {
                crud: [CRUDAction.READ],
                activation: [],
                approval: []
            },
            constraints: { sameUniversity: true, sameCollege: true, sameDepartment: true }
        },
        {
            targetRole : UserRole.PARENT,
            actions :{
                crud : [CRUDAction.READ],
                activation : [],
                approval : [],
            },
            constraints : {sameUniversity : true, sameCollege : true , sameDepartment : true}
        }
    ],

    [UserRole.STUDENT]: [
        {
            targetRole: UserRole.STUDENT,
            actions: {
                crud: [CRUDAction.READ, CRUDAction.UPDATE],
                activation: [],
                approval: []
            },
            constraints: { onlySelf: true }
        },
        {
            targetRole : UserRole.PARENT,
            actions : {
                crud : [CRUDAction.READ],
                activation : [],
                approval : [ApprovalAction.APPROVE , ApprovalAction.REJECT]
            },
            constraints : {linkedToParent : true}
        }
    ],
    [UserRole.PARENT]:[
        {
            targetRole : UserRole.STUDENT,
            actions : {
                crud : [CRUDAction.READ],
                activation : [],
                approval : []
            },
            constraints : {linkedToChild : true}
        },
        {
            targetRole : UserRole.PARENT,
            actions : {
                crud : [CRUDAction.READ , CRUDAction.UPDATE],
                activation : [],
                approval : []
            },
            constraints : {onlySelf : true}
        }
    ]
};

/**
 * Approval workflow hierarchy
 * Defines who approves whom
 */
export const APPROVAL_HIERARCHY: Record<UserRole, UserRole | null> = {
    [UserRole.SUPER_ADMIN]: null, // No approval needed
    [UserRole.UNIVERSITY_ADMIN]: UserRole.SUPER_ADMIN,
    [UserRole.COLLEGE_ADMIN]: UserRole.UNIVERSITY_ADMIN,
    [UserRole.HOD]: UserRole.COLLEGE_ADMIN,
    [UserRole.FACULTY]: UserRole.HOD,
    [UserRole.STUDENT]: UserRole.HOD,
    [UserRole.PARENT]: UserRole.HOD
};
