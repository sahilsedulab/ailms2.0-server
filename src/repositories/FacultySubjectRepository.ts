import AppDataSource from '../ormconfig';
import { FacultySubject } from '../entities/FacultySubject';
import { Repository } from 'typeorm';

export class FacultySubjectRepository {
    private repository: Repository<FacultySubject>;

    constructor() {
        this.repository = AppDataSource.getRepository(FacultySubject);
    }

    /**
     * Allocate a subject to faculty with metadata
     */
    async allocate(
        facultyId: string,
        subjectId: string,
        allocatedBy: string,
        notes?: string
    ): Promise<FacultySubject> {
        // Check if allocation already exists
        const existing = await this.repository.findOne({
            where: { facultyId, subjectId }
        });

        if (existing) {
            // Update existing allocation
            existing.allocatedBy = allocatedBy;
            existing.isActive = 1;
            existing.notes = notes || existing.notes;
            existing.updatedAt = new Date();
            return await this.repository.save(existing);
        }

        // Create new allocation
        const allocation = this.repository.create({
            facultyId,
            subjectId,
            allocatedBy,
            notes,
            isActive: 1
        });

        return await this.repository.save(allocation);
    }

    /**
     * Get all allocations for a faculty
     */
    async findByFacultyId(facultyId: string, activeOnly: boolean = true): Promise<FacultySubject[]> {
        const where: any = { facultyId };
        if (activeOnly) {
            where.isActive = 1;
        }

        return await this.repository.find({
            where,
            relations: ['subject', 'allocator'],
            order: { allocatedAt: 'DESC' }
        });
    }

    /**
     * Get all allocations for a subject
     */
    async findBySubjectId(subjectId: string, activeOnly: boolean = true): Promise<FacultySubject[]> {
        const where: any = { subjectId };
        if (activeOnly) {
            where.isActive = 1;
        }

        return await this.repository.find({
            where,
            relations: ['faculty', 'allocator'],
            order: { allocatedAt: 'DESC' }
        });
    }

    /**
     * Get allocation details
     */
    async findOne(facultyId: string, subjectId: string): Promise<FacultySubject | null> {
        return await this.repository.findOne({
            where: { facultyId, subjectId },
            relations: ['faculty', 'subject', 'allocator']
        });
    }

    /**
     * Deactivate an allocation (soft delete)
     */
    async deactivate(facultyId: string, subjectId: string): Promise<boolean> {
        const result = await this.repository.update(
            { facultyId, subjectId },
            { isActive: 0, updatedAt: new Date() }
        );
        return result.affected !== 0;
    }

    /**
     * Reactivate an allocation
     */
    async reactivate(facultyId: string, subjectId: string): Promise<boolean> {
        const result = await this.repository.update(
            { facultyId, subjectId },
            { isActive: 1, updatedAt: new Date() }
        );
        return result.affected !== 0;
    }

    /**
     * Permanently remove an allocation
     */
    async remove(facultyId: string, subjectId: string): Promise<boolean> {
        const result = await this.repository.delete({ facultyId, subjectId });
        return result.affected !== 0;
    }

    /**
     * Update notes for an allocation
     */
    async updateNotes(facultyId: string, subjectId: string, notes: string): Promise<boolean> {
        const result = await this.repository.update(
            { facultyId, subjectId },
            { notes, updatedAt: new Date() }
        );
        return result.affected !== 0;
    }

    /**
     * Get allocation history for a faculty (including inactive)
     */
    async getHistory(facultyId: string): Promise<FacultySubject[]> {
        return await this.repository.find({
            where: { facultyId },
            relations: ['subject', 'allocator'],
            order: { allocatedAt: 'DESC' }
        });
    }

    /**
     * Get allocations by allocator (HOD)
     */
    async findByAllocator(allocatorId: string): Promise<FacultySubject[]> {
        return await this.repository.find({
            where: { allocatedBy: allocatorId },
            relations: ['faculty', 'subject'],
            order: { allocatedAt: 'DESC' }
        });
    }
}
