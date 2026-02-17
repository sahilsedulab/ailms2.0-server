import AppDataSource from '../ormconfig';
import { SubjectRequest } from '../entities/SubjectRequest';
import { Repository } from 'typeorm';

export class SubjectRequestRepository {
    private repository: Repository<SubjectRequest>;

    constructor() {
        this.repository = AppDataSource.getRepository(SubjectRequest);
    }

    async create(data: Partial<SubjectRequest>): Promise<SubjectRequest> {
        const request = this.repository.create(data);
        return await this.repository.save(request);
    }

    async findById(id: string): Promise<SubjectRequest | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ['faculty', 'subject']
        });
    }

    async findPendingByDepartment(departmentId: string): Promise<SubjectRequest[]> {
        return await this.repository.find({
            where: { 
                departmentId,
                status: 'pending'
            },
            relations: ['faculty', 'subject'],
            order: { createdAt: 'DESC' }
        });
    }

    async findByFacultyId(facultyId: string): Promise<SubjectRequest[]> {
        return await this.repository.find({
            where: { facultyId },
            relations: ['subject'],
            order: { createdAt: 'DESC' }
        });
    }

    async findExistingRequest(facultyId: string, subjectId: string): Promise<SubjectRequest | null> {
        return await this.repository.findOne({
            where: { 
                facultyId,
                subjectId,
                status: 'pending'
            }
        });
    }

    async approve(id: string, reviewerId: string): Promise<SubjectRequest | null> {
        await this.repository.update(id, {
            status: 'approved',
            reviewedBy: reviewerId,
            reviewedAt: new Date()
        });
        return await this.findById(id);
    }

    async reject(id: string, reviewerId: string, reason?: string): Promise<SubjectRequest | null> {
        await this.repository.update(id, {
            status: 'rejected',
            reviewedBy: reviewerId,
            reviewedAt: new Date(),
            rejectionReason: reason
        });
        return await this.findById(id);
    }

    async countPendingByDepartment(departmentId: string): Promise<number> {
        return await this.repository.count({
            where: { 
                departmentId,
                status: 'pending'
            }
        });
    }
}
