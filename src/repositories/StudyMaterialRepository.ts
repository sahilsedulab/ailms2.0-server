import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { StudyMaterial, StudyMaterialType } from "../entities/StudyMaterial";

export class StudyMaterialRepository {
    private repository: Repository<StudyMaterial>;

    constructor() {
        this.repository = AppDataSource.getRepository(StudyMaterial);
    }

    // Create Material
    async create(data: Partial<StudyMaterial>): Promise<StudyMaterial> {
        const entity = this.repository.create(data);
        return await this.repository.save(entity);
    }

    // Find by ID
    async findById(id: string): Promise<StudyMaterial | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ["subject", "uploadedBy"],
        });
    }

    // Find by Subject and Type (e.g., Get Syllabus for Subject X)
    async findBySubjectAndType(
        subjectId: string, 
        type: StudyMaterialType, 
        isActive: boolean = true
    ): Promise<StudyMaterial[]> {
        return await this.repository.find({
            where: { 
                subjectId, 
                type, 
                isActive: isActive ? 1 : 0 
            },
            order: { createdAt: "DESC" },
            relations: ["subject", "uploadedBy"] // <--- ADDED "subject"
        });
    }

    // Find materials by subject with academic filtering (for students)
    async findBySubjectWithAcademicFilter(
        subjectId: string,
        year?: number,
        semester?: string,
        division?: string,
        type?: StudyMaterialType,
        isActive: boolean = true
    ): Promise<StudyMaterial[]> {
        const where: any = { 
            subjectId,
            isActive: isActive ? 1 : 0
        };

        // For student filtering, all academic parameters must match if provided
        if (year) where.year = year;
        if (semester) where.semester = semester;
        if (type) where.type = type;

        let query = this.repository.createQueryBuilder('material')
            .leftJoinAndSelect('material.subject', 'subject')
            .leftJoinAndSelect('material.uploadedBy', 'uploadedBy')
            .where(where)
            .orderBy('material.createdAt', 'DESC');

        // Add division filtering using JSON_CONTAINS for MySQL
        // Division must match exactly if provided (for student filtering)
        if (division) {
            query = query.andWhere('JSON_CONTAINS(material.division, :division)', { 
                division: JSON.stringify(division) 
            });
        }

        return await query.getMany();
    }

    //  Find ALL materials for a subject
    async findAllBySubject(
        subjectId: string,
        isActive: boolean = true
    ): Promise<StudyMaterial[]> {
        return await this.repository.find({
            where: { 
                subjectId, 
                isActive: isActive ? 1 : 0 
            },
            order: { createdAt: "DESC" },
            relations: ["subject", "uploadedBy"]
        });
    }

    // Find materials by department, year, semester, and division (all must match for students)
    async findByDepartmentYearSemester(
        departmentId: string,
        year?: number,
        semester?: string,
        division?: string,
        type?: StudyMaterialType,
        isActive: boolean = true
    ): Promise<StudyMaterial[]> {
        const where: any = { 
            departmentId,
            isActive: isActive ? 1 : 0
        };

        // For student filtering, all academic parameters must match if provided
        if (year) where.year = year;
        if (semester) where.semester = semester;
        if (type) where.type = type;

        let query = this.repository.createQueryBuilder('material')
            .leftJoinAndSelect('material.subject', 'subject')
            .leftJoinAndSelect('material.uploadedBy', 'uploadedBy')
            .where(where)
            .orderBy('material.createdAt', 'DESC');

        // Add division filtering using JSON_CONTAINS for MySQL
        // Division must match exactly if provided (for student filtering)
        if (division) {
            query = query.andWhere('JSON_CONTAINS(material.division, :division)', { 
                division: JSON.stringify(division) 
            });
        }

        return await query.getMany();
    }

    // Deactive the subject
    async deactivate(id: string): Promise<void> {
        await this.repository.update(id, { isActive: 0 });
    }
    // Reactivate (Undo Delete)
    async reactivate(id: string): Promise<void> {
        await this.repository.update(id, { isActive: 1 });
    }

    async save(entity: StudyMaterial): Promise<StudyMaterial> {
        return await this.repository.save(entity);
    }
}