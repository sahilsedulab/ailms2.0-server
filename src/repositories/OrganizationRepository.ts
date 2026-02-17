import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { University } from '../entities/University';
import { College } from '../entities/College';
import { Department } from '../entities/Department';
import { Subject } from '../entities/Subject';

export class UniversityRepository {
    private repository: Repository<University>;

    constructor() {
        this.repository = AppDataSource.getRepository(University);
    }

    async create(data: Partial<University>): Promise<University> {
        const entity = this.repository.create(data);
        return await this.repository.save(entity);
    }

    async findById(id: string): Promise<University | null> {
        return await this.repository.findOne({ where: { id } });
    }

    async findByCode(code: string): Promise<University | null> {
        return await this.repository.findOne({ where: { code } });
    }

    async findAll(isActive?: boolean): Promise<University[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find();
    }

    async update(id: string, data: Partial<University>): Promise<University | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }
}

export class CollegeRepository {
    private repository: Repository<College>;

    constructor() {
        this.repository = AppDataSource.getRepository(College);
    }

    async create(data: Partial<College>): Promise<College> {
        const entity = this.repository.create(data);
        return await this.repository.save(entity);
    }

    async findById(id: string): Promise<College | null> {
        return await this.repository.findOne({ where: { id } });
    }

    async findByCode(code: string): Promise<College | null> {
        return await this.repository.findOne({ where: { code } });
    }

    async findByUniversity(universityId: string, isActive?: boolean): Promise<College[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { universityId, isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find({ where: { universityId } });
    }

    async findAll(isActive?: boolean): Promise<College[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find();
    }

    async update(id: string, data: Partial<College>): Promise<College | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }
}

export class DepartmentRepository {
    private repository: Repository<Department>;

    constructor() {
        this.repository = AppDataSource.getRepository(Department);
    }

    async create(data: Partial<Department>): Promise<Department> {
        const entity = this.repository.create(data);
        return await this.repository.save(entity);
    }

    async findById(id: string): Promise<Department | null> {
        return await this.repository.findOne({ where: { id } });
    }

    async findByCode(code: string): Promise<Department | null> {
        return await this.repository.findOne({ where: { code } });
    }

    async findByCollege(collegeId: string, isActive?: boolean, page?: number, limit?: number): Promise<{ departments: Department[], total: number }> {
        const whereCondition: any = { collegeId };
        if (isActive !== undefined) {
            whereCondition.isActive = isActive ? 1 : 0;
        }

        // If pagination parameters are provided
        if (page !== undefined && limit !== undefined) {
            const skip = (page - 1) * limit;
            const [departments, total] = await this.repository.findAndCount({
                where: whereCondition,
                skip,
                take: limit,
                order: { name: 'ASC' }
            });
            return { departments, total };
        }

        // Without pagination, return all departments
        const departments = await this.repository.find({ where: whereCondition });
        return { departments, total: departments.length };
    }

    async findByUniversity(universityId: string, isActive?: boolean): Promise<Department[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { universityId, isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find({ where: { universityId } });
    }

    async findAll(isActive?: boolean): Promise<Department[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find();
    }

    async update(id: string, data: Partial<Department>): Promise<Department | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }
}

export class SubjectRepository {
    private repository: Repository<Subject>;

    constructor() {
        this.repository = AppDataSource.getRepository(Subject);
    }

    async create(data: Partial<Subject>): Promise<Subject> {
        const entity = this.repository.create(data);
        return await this.repository.save(entity);
    }

    async findById(id: string): Promise<Subject | null> {
        return await this.repository.findOne({ where: { id } });
    }

    async findByIdWithFaculty(id: string): Promise<Subject | null> {
        return await this.repository.findOne({ 
            where: { id },
            relations: ['facultyAllocations', 'facultyAllocations.faculty']
        });
    }

    async findByIds(ids: string[]): Promise<Subject[]> {
        if (ids.length === 0) return [];
        return await this.repository.findByIds(ids);
    }

    async findByCode(code: string): Promise<Subject | null> {
        return await this.repository.findOne({ where: { code } });
    }

    async findByDepartment(departmentId: string, isActive?: boolean, page?: number, limit?: number): Promise<{ subjects: Subject[], total: number }> {
        const whereCondition: any = { departmentId };
        if (isActive !== undefined) {
            whereCondition.isActive = isActive ? 1 : 0;
        }

        // If pagination parameters are provided
        if (page !== undefined && limit !== undefined) {
            const skip = (page - 1) * limit;
            const [subjects, total] = await this.repository.findAndCount({
                where: whereCondition,
                skip,
                take: limit,
                order: { name: 'ASC' }
            });
            return { subjects, total };
        }

        // Without pagination, return all subjects
        const subjects = await this.repository.find({ where: whereCondition });
        return { subjects, total: subjects.length };
    }

    async findByCollege(collegeId: string, isActive?: boolean): Promise<Subject[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { collegeId, isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find({ where: { collegeId } });
    }

    async findByUniversity(universityId: string, isActive?: boolean): Promise<Subject[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { universityId, isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find({ where: { universityId } });
    }

    async findAll(isActive?: boolean): Promise<Subject[]> {
        if (isActive !== undefined) {
            return await this.repository.find({ where: { isActive: isActive ? 1 : 0 } });
        }
        return await this.repository.find();
    }

    async update(id: string, data: Partial<Subject>): Promise<Subject | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }
}
