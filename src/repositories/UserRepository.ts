import { In, Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { User } from '../entities/User';
import { Subject } from '../entities/Subject';

export class UserRepository {
    private repository: Repository<User>;

    constructor() {
        this.repository = AppDataSource.getRepository(User);
    }

    async create(userData: Partial<User>): Promise<User> {
        // Automatically populate university and college names if IDs are provided
        if (userData.universityId && !userData.universityName) {
            const { University } = require('../entities/University');
            const universityRepo = AppDataSource.getRepository(University);
            const university = await universityRepo.findOne({ where: { id: userData.universityId } });
            if (university) {
                userData.universityName = university.name;
            }
        }

        if (userData.collegeId && !userData.collegeName) {
            const { College } = require('../entities/College');
            const collegeRepo = AppDataSource.getRepository(College);
            const college = await collegeRepo.findOne({ where: { id: userData.collegeId } });
            if (college) {
                userData.collegeName = college.name;
            }
        }

        const user = this.repository.create(userData);
        return await this.repository.save(user);
    }

    async findById(id: string): Promise<User | null> {
        return await this.repository.findOne({ where: { id } });
    }

    async findByKeycloakId(keycloakId: string): Promise<User | null> {
        return await this.repository.findOne({ where: { keycloakId } });
    }

    async findByEmail(email: string): Promise<User | null> {
        return await this.repository.findOne({ where: { email } });
    }

    async findPendingApprovalsByRole(
        role: string, 
        filters?: Partial<User>,
        page?: number,
        limit?: number,
        searchTerm?: string
    ): Promise<User[] | { users: User[], total: number }> {
        // If pagination is requested, use query builder
        if (page && limit) {
            const queryBuilder = this.repository.createQueryBuilder('user');
            
            queryBuilder.where('user.role = :role', { role });
            queryBuilder.andWhere('user.isApproved = :isApproved', { isApproved: 0 });
            queryBuilder.andWhere('user.isActive = :isActive', { isActive: 1 });
            
            // Add filters
            if (filters) {
                if (filters.universityId) {
                    queryBuilder.andWhere('user.universityId = :universityId', { universityId: filters.universityId });
                }
                if (filters.collegeId) {
                    queryBuilder.andWhere('user.collegeId = :collegeId', { collegeId: filters.collegeId });
                }
                if (filters.departmentId) {
                    queryBuilder.andWhere('user.departmentId = :departmentId', { departmentId: filters.departmentId });
                }
            }
            
            // Add search filter
            if (searchTerm) {
                queryBuilder.andWhere(
                    '(user.fullname LIKE :search OR user.email LIKE :search OR user.mobileNumber LIKE :search)',
                    { search: `%${searchTerm}%` }
                );
            }
            
            // Get total count
            const total = await queryBuilder.getCount();
            
            // Apply pagination
            queryBuilder.skip((page - 1) * limit);
            queryBuilder.limit(limit);
            
            // Order by creation date
            queryBuilder.orderBy('user.createdAt', 'DESC');
            
            const users = await queryBuilder.getMany();
            
            return { users, total };
        }
        
        // Without pagination, return simple array
        const where: any = {
            role,
            isApproved: 0,
            isActive: 1,
            ...filters
        };
        return await this.repository.find({ where });
    }

    async findPendingApprovalsMultipleRoles(
        roles: string[], 
        filters?: Partial<User>,
        page?: number,
        limit?: number,
        searchTerm?: string
    ): Promise<{ users: User[], total: number }> {
        const queryBuilder = this.repository.createQueryBuilder('user');
        
        // Build OR conditions for multiple roles
        queryBuilder.where('user.isApproved = :isApproved', { isApproved: 0 });
        queryBuilder.andWhere('user.isActive = :isActive', { isActive: 1 });
        
        // Add role filter
        if (roles.length > 0) {
            queryBuilder.andWhere('user.role IN (:...roles)', { roles });
        }
        
        // Add additional filters
        if (filters) {
            if (filters.universityId) {
                queryBuilder.andWhere('user.universityId = :universityId', { universityId: filters.universityId });
            }
            if (filters.collegeId) {
                queryBuilder.andWhere('user.collegeId = :collegeId', { collegeId: filters.collegeId });
            }
            if (filters.departmentId) {
                queryBuilder.andWhere('user.departmentId = :departmentId', { departmentId: filters.departmentId });
            }
        }
        
        // Add search filter
        if (searchTerm && searchTerm.trim()) {
            queryBuilder.andWhere(
                '(user.fullname LIKE :search OR user.email LIKE :search OR user.mobileNumber LIKE :search)',
                { search: `%${searchTerm}%` }
            );
        }
        
        // Get total count
        const total = await queryBuilder.getCount();
        
        // Add pagination
        if (page && limit) {
            queryBuilder.skip((page - 1) * limit);
            queryBuilder.take(limit);
        }
        
        // Order by creation date (newest first)
        queryBuilder.orderBy('user.createdAt', 'DESC');
        
        const users = await queryBuilder.getMany();
        
        return { users, total };
    }

    async update(id: string, userData: Partial<User>): Promise<User | null> {
        // Automatically populate university and college names if IDs are updated
        if (userData.universityId && !userData.universityName) {
            const { University } = require('../entities/University');
            const universityRepo = AppDataSource.getRepository(University);
            const university = await universityRepo.findOne({ where: { id: userData.universityId } });
            if (university) {
                userData.universityName = university.name;
            }
        }

        if (userData.collegeId && !userData.collegeName) {
            const { College } = require('../entities/College');
            const collegeRepo = AppDataSource.getRepository(College);
            const college = await collegeRepo.findOne({ where: { id: userData.collegeId } });
            if (college) {
                userData.collegeName = college.name;
            }
        }

        await this.repository.update(id, userData);
        return await this.findById(id);
    }

    async approve(id: string, approverKeycloakId: string): Promise<User | null> {
        await this.repository.update(id, {
            isApproved: 1,
            approvedBy: approverKeycloakId,
            approvedAt: new Date()
        });
        return await this.findById(id);
    }

    async reject(id: string, rejectorKeycloakId: string, reason?: string): Promise<User | null> {
        await this.repository.update(id, {
            isActive: 0,
            isRejected: 1,
            rejectedBy: rejectorKeycloakId,
            rejectedAt: new Date(),
            rejectionReason: reason
        });
        return await this.findById(id);
    }

    async findAll(filters?: Partial<User>, page?: number, limit?: number): Promise<{ users: User[], total: number }> {
        // If pagination parameters are provided
        if (page !== undefined && limit !== undefined) {
            const skip = (page - 1) * limit;
            const [users, total] = await this.repository.findAndCount({
                where: filters,
                skip,
                take: limit,
                order: { fullname: 'ASC' }
            });
            return { users, total };
        }

        // Without pagination, return all users
        const users = await this.repository.find({ where: filters });
        return { users, total: users.length };
    }

    /**
     * Check if a university already has an admin
     */
    async hasUniversityAdmin(universityId: string): Promise<boolean> {
        const count = await this.repository.count({
            where: {
                role: 'university_admin',
                universityId,
                isActive: 1,
                isApproved: 1
            }
        });
        return count > 0;
    }

    /**
     * Check if a college already has an admin
     */
    async hasCollegeAdmin(collegeId: string): Promise<boolean> {
        const count = await this.repository.count({
            where: {
                role: 'college_admin',
                collegeId,
                isActive: 1,
                isApproved: 1
            }
        });
        return count > 0;
    }

    /**
     * Find existing university admin for a university
     */
    async findUniversityAdmin(universityId: string): Promise<User | null> {
        return await this.repository.findOne({
            where: {
                role: 'university_admin',
                universityId,
                isActive: 1,
                isApproved: 1
            }
        });
    }

    /**
     * Find user by university ID and role
     */
    async findByUniversityIdAndRole(universityId: string, role: string): Promise<User | null> {
        return await this.repository.findOne({
            where: {
                role,
                universityId,
                isActive: 1,
                isApproved: 1
            }
        });
    }

    /**
     * Find user by college ID and role
     */
    async findByCollegeIdAndRole(collegeId: string, role: string): Promise<User | null> {
        return await this.repository.findOne({
            where: {
                role,
                collegeId,
                isActive: 1,
                isApproved: 1
            }
        });
    }

    /**
     * Find user by department ID and role
     */
    async findByDepartmentIdAndRole(departmentId: string, role: string): Promise<User | null> {
        return await this.repository.findOne({
            where: {
                role,
                departmentId,
                isActive: 1,
                isApproved: 1
            }
        });
    }

    /**
     * Find existing college admin for a college
     */
    async findCollegeAdmin(collegeId: string): Promise<User | null> {
        return await this.repository.findOne({
            where: {
                role: 'college_admin',
                collegeId,
                isActive: 1,
                isApproved: 1
            }
        });
    }

    /**
     * HOD allocate subjects to faculty
     * Now uses FacultySubject entity with metadata support
     * @deprecated Use FacultySubjectRepository.allocate() for better metadata control
     */
    async allocateSubjects(facultyId: string, subjectIds: string[], allocatedBy?: string): Promise<User | null> {
        // Import FacultySubject entity
        const { FacultySubject } = require('../entities/FacultySubject');
        const facultySubjectRepo = AppDataSource.getRepository(FacultySubject);

        // 1. Validate faculty exists
        const faculty = await this.repository.findOne({
            where: { id: facultyId }
        });

        if (!faculty) {
            throw new Error(`Faculty with ID ${facultyId} not found.`);
        }

        // 2. Validate subjects exist
        const subjectRepo = AppDataSource.getRepository(Subject);
        const selectedSubjects = await subjectRepo.find({
            where: {
                id: In(subjectIds)
            }
        });

        if (selectedSubjects.length !== subjectIds.length) {
            const foundIds = selectedSubjects.map(s => s.id);
            const missingIds = subjectIds.filter(id => !foundIds.includes(id));
            throw new Error(`The following Subject IDs do not exist: ${missingIds.join(', ')}`);
        }

        // 3. Get existing allocations
        const existingAllocations = await facultySubjectRepo.find({
            where: { facultyId }
        });
        const existingSubjectIds = existingAllocations.map((a: any) => a.subjectId);

        // 4. Remove allocations not in the new list
        const toRemove = existingSubjectIds.filter((id: string) => !subjectIds.includes(id));
        if (toRemove.length > 0) {
            await facultySubjectRepo.delete(
                toRemove.map((subjectId: string) => ({ facultyId, subjectId }))
            );
        }

        // 5. Add or update allocations
        for (const subjectId of subjectIds) {
            const existing = existingAllocations.find((a: any) => a.subjectId === subjectId);

            if (existing) {
                // Update existing
                await facultySubjectRepo.update(
                    { facultyId, subjectId },
                    {
                        isActive: 1,
                        allocatedBy: allocatedBy || existing.allocatedBy,
                        updatedAt: new Date()
                    }
                );
            } else {
                // Create new
                await facultySubjectRepo.save({
                    facultyId,
                    subjectId,
                    allocatedBy,
                    isActive: 1
                });
            }
        }

        // 6. Return updated faculty with relations
        return await this.findByIdWithSubjects(facultyId);
    }

    /**
     * Allocate subjects with metadata (allocatedBy, notes)
     * Recommended: Use FacultySubjectRepository.allocate() instead
     */
    async allocateSubjectsWithMetadata(
        facultyId: string,
        subjectIds: string[],
        allocatedBy: string,
        notes?: string
    ): Promise<void> {
        const { FacultySubject } = require('../entities/FacultySubject');
        const facultySubjectRepo = AppDataSource.getRepository(FacultySubject);

        for (const subjectId of subjectIds) {
            const existing = await facultySubjectRepo.findOne({
                where: { facultyId, subjectId }
            });

            if (existing) {
                await facultySubjectRepo.update(
                    { facultyId, subjectId },
                    {
                        allocatedBy,
                        notes,
                        isActive: 1,
                        updatedAt: new Date()
                    }
                );
            } else {
                await facultySubjectRepo.save({
                    facultyId,
                    subjectId,
                    allocatedBy,
                    notes,
                    isActive: 1
                });
            }
        }
    }

    /**
     * Find user by ID with subjects relation
     * Now includes metadata through facultySubjects relation
     */
    async findByIdWithSubjects(id: string): Promise<User | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ['facultySubjects', 'facultySubjects.subject', 'facultySubjects.allocator']
        });
    }

    /**
     * Find all faculty and HOD in a department with their subjects
     * Now includes metadata through facultySubjects relation
     */
    async findFacultyWithSubjectsByDepartment(departmentId: string): Promise<User[]> {
        return await this.repository.find({
            where: [
                {
                    role: 'faculty',
                    departmentId,
                    isActive: 1,
                    isApproved: 1
                },
                {
                    role: 'hod',
                    departmentId,
                    isActive: 1,
                    isApproved: 1
                }
            ],
            relations: ['facultySubjects', 'facultySubjects.subject', 'facultySubjects.allocator']
        });
    }

    /**
     * Find all students in particular department
     */

    async findStudentsByDepartmentId(departmentId: string): Promise<User[]> {
        return await this.repository.find({
            where: {
                departmentId: departmentId,
                role: 'student',
                isActive: 1
            },
            select: ['id']
        });
    }

    /**
     * Permanently delete a user from the database
     * WARNING: This is a hard delete and cannot be undone
     */
    async permanentDelete(id: string): Promise<boolean> {
        try {
            const result = await this.repository.delete(id);
            return (result.affected ?? 0) > 0;
        } catch (error) {
            throw new Error(`Failed to permanently delete user with ID ${id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    /**
     * Permanently delete multiple users from the database
     * WARNING: This is a hard delete and cannot be undone
     */
    async permanentDeleteMultiple(ids: string[]): Promise<{ deleted: number; failed: string[] }> {
        const results = { deleted: 0, failed: [] as string[] };

        for (const id of ids) {
            try {
                const deleted = await this.permanentDelete(id);
                if (deleted) {
                    results.deleted++;
                } else {
                    results.failed.push(id);
                }
            } catch (error) {
                results.failed.push(id);
            }
        }

        return results;
    }

}
