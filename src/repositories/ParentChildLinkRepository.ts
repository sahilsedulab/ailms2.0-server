import { Repository, In } from 'typeorm';
import AppDataSource from '../ormconfig';
import { ParentChildLink } from '../entities/ParentChildLink';

export class ParentChildLinkRepository {
    private repository: Repository<ParentChildLink>;

    constructor() {
        this.repository = AppDataSource.getRepository(ParentChildLink);
    }

    async create(linkData: Partial<ParentChildLink>): Promise<ParentChildLink> {
        const link = this.repository.create(linkData);
        return await this.repository.save(link);
    }

    async findById(id: string): Promise<ParentChildLink | null> {
        return await this.repository.findOne({ 
            where: { id },
            relations: ['parent', 'student']
        });
    }

    async findByIds(ids: string[]): Promise<ParentChildLink[]> {
        if (ids.length === 0) return [];
        return await this.repository.find({
            where: { id: In(ids) },
            relations: ['parent', 'student']
        });
    }

    async findByParentAndStudent(parentId: string, studentId: string): Promise<ParentChildLink | null> {
        return await this.repository.findOne({
            where: { parentId, studentId, isActive: 1 }
        });
    }

    async findByParentId(parentId: string): Promise<ParentChildLink[]> {
        return await this.repository.find({
            where: { parentId, isActive: 1 },
            relations: ['student']
        });
    }

    async findByStudentId(studentId: string): Promise<ParentChildLink[]> {
        return await this.repository.find({
            where: { studentId, isActive: 1 },
            relations: ['parent']
        });
    }

    async findPendingForHod(universityId: string, collegeId: string, departmentId: string): Promise<ParentChildLink[]> {
        // Get links where student is in this department AND student has already approved, but HOD hasn't
        return await this.repository
            .createQueryBuilder('link')
            .leftJoinAndSelect('link.parent', 'parent')
            .leftJoinAndSelect('link.student', 'student')
            .where('student.universityId = :universityId', { universityId })
            .andWhere('student.collegeId = :collegeId', { collegeId })
            .andWhere('student.departmentId = :departmentId', { departmentId })
            .andWhere('link.isStudentApproved = :isStudentApproved', { isStudentApproved: 1 })
            .andWhere('link.isHodApproved = :isHodApproved', { isHodApproved: 0 })
            .andWhere('link.isRejected = :isRejected', { isRejected: 0 })
            .andWhere('link.isActive = :isActive', { isActive: 1 })
            .getMany();
    }

    async findPendingForStudent(studentId: string): Promise<ParentChildLink[]> {
        return await this.repository.find({
            where: {
                studentId,
                isStudentApproved: 0,
                isRejected: 0,
                isActive: 1
            },
            relations: ['parent']
        });
    }

    async findAllByStudentId(studentId: string): Promise<ParentChildLink[]> {
        return await this.repository.find({
            where: { studentId, isActive: 1 },
            relations: ['parent'],
            order: { createdAt: 'DESC' }
        });
    }

    async findFullyApprovedChildren(parentId: string): Promise<ParentChildLink[]> {
        return await this.repository.find({
            where: {
                parentId,
                isHodApproved: 1,
                isStudentApproved: 1,
                isRejected: 0,
                isActive: 1
            },
            relations: ['student']
        });
    }

    async hodApprove(linkId: string, hodKeycloakId: string): Promise<ParentChildLink | null> {
        await this.repository.update(linkId, {
            isHodApproved: 1,
            hodApprovedBy: hodKeycloakId,
            hodApprovedAt: new Date(),
            status: 'fully_approved'
        });
        return await this.findById(linkId);
    }

    async studentApprove(linkId: string): Promise<ParentChildLink | null> {
        await this.repository.update(linkId, {
            isStudentApproved: 1,
            studentApprovedAt: new Date(),
            status: 'student_approved'
        });
        return await this.findById(linkId);
    }

    async reject(linkId: string, rejectorId: string, reason?: string): Promise<ParentChildLink | null> {
        await this.repository.update(linkId, {
            isRejected: 1,
            rejectedBy: rejectorId,
            rejectedAt: new Date(),
            rejectionReason: reason,
            status: 'rejected',
            isActive: 0
        });
        return await this.findById(linkId);
    }

    async update(linkId: string, data: Partial<ParentChildLink>): Promise<ParentChildLink | null> {
        await this.repository.update(linkId, data);
        return await this.findById(linkId);
    }

    async delete(linkId: string): Promise<void> {
        await this.repository.update(linkId, { isActive: 0 });
    }
}
