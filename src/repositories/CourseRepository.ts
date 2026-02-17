import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { Course } from "../entities/Course";

export class CourseRepository {
  private repository: Repository<Course>;

  constructor() {
    this.repository = AppDataSource.getRepository(Course);
  }

  async create(data: Partial<Course>): Promise<Course> {
    const entity = this.repository.create(data);
    return await this.repository.save(entity);
  }

  async findById(id: string): Promise<Course | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ["department"],
    });
  }

  async findByCode(code: string): Promise<Course | null> {
    return await this.repository.findOne({
      where: { code },
    });
  }

  async findByDepartment(
    departmentId: string,
    isActive: boolean = true
  ): Promise<Course[]> {
    return await this.repository.find({
      where: { departmentId, isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  async findByCollege(
    collegeId: string,
    isActive: boolean = true
  ): Promise<Course[]> {
    return await this.repository.find({
      where: { collegeId, isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  async findByUniversity(
    universityId: string,
    isActive: boolean = true
  ): Promise<Course[]> {
    return await this.repository.find({
      where: { universityId, isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  async findByCreator(
    createdById: string,
    isActive: boolean = true
  ): Promise<Course[]> {
    return await this.repository.find({
      where: { createdById, isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  async findAll(isActive: boolean = true): Promise<Course[]> {
    return await this.repository.find({
      where: { isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  async update(id: string, data: Partial<Course>): Promise<Course | null> {
    await this.repository.update(id, data);
    return await this.findById(id);
  }

  async deactivate(id: string): Promise<void> {
    await this.repository.update(id, { isActive: 0 });
  }

  async activate(id: string): Promise<void> {
    await this.repository.update(id, { isActive: 1 });
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

  async getSubjectsByCourse(courseId: string): Promise<any[]> {
    const SubjectRepository = AppDataSource.getRepository("Subject");
    return await SubjectRepository.find({
      where: { courseId, isActive: 1 },
      order: { createdAt: "DESC" },
    });
  }
}
