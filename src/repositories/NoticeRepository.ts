import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { Notice, NoticeAudience } from "../entities/Notice";

export class NoticeRepository {
  private repository: Repository<Notice>;

  constructor() {
    this.repository = AppDataSource.getRepository(Notice);
  }

  // 🔹 Create notice
  async create(data: Partial<Notice>): Promise<Notice> {
    const entity = this.repository.create(data);
    return await this.repository.save(entity);
  }

  // 🔹 Find by ID
  async findById(id: string): Promise<Notice | null> {
    return await this.repository.findOne({
      where: { id },
      relations: ["department"],
    });
  }

  // 🔹 Find multiple notices by IDs
  async findByIds(ids: string[]): Promise<Notice[]> {
    if (ids.length === 0) return [];
    return await this.repository.findByIds(ids);
  }

  // 🔹 Get notices by department + audience
  async findByDepartmentAndAudience(
    departmentId: string,
    audience: NoticeAudience,
    isActive: boolean = true
  ): Promise<Notice[]> {
    const activeValue = isActive ? 1 : 0;
    return await this.repository.find({
      where: [
        {
          departmentId,
          targetAudience: audience,
          isActive: activeValue,
        },
        {
          departmentId,
          targetAudience: NoticeAudience.BOTH,
          isActive: activeValue,
        },
      ],
      order: { createdAt: "DESC" },
    });
  }

  // 🔹 Get all notices of a department
  async findByDepartment(
    departmentId: string,
    isActive: boolean = true
  ): Promise<Notice[]> {
    return await this.repository.find({
      where: { departmentId, isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  // 🔹 Get notices created by HOD/Admin
  async findByCreator(
    createdById: string,
    isActive: boolean = true
  ): Promise<Notice[]> {
    return await this.repository.find({
      where: { createdById, isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  // 🔹 Get all active notices (admin use-case)
  async findAll(isActive: boolean = true): Promise<Notice[]> {
    return await this.repository.find({
      where: { isActive: isActive ? 1 : 0 },
      order: { createdAt: "DESC" },
    });
  }

  // 🔹 Find notices by filters (universityId, collegeId, departmentId)
  async findByFilters(filters: {
    universityId?: string;
    collegeId?: string;
    departmentId?: string;
    isActive?: number;
  }): Promise<Notice[]> {
    return await this.repository.find({
      where: filters,
      order: { createdAt: "DESC" },
    });
  }

  // 🔹 Update notice
  async update(id: string, data: Partial<Notice>): Promise<Notice | null> {
    await this.repository.update(id, data);
    return await this.findById(id);
  }

  // 🔹 Soft disable notice
  async deactivate(id: string): Promise<void> {
    await this.repository.update(id, { isActive: 0 });
  }

  async deleteExpiredNotices(): Promise<number> {
    const result = await this.repository
      .createQueryBuilder()
      .delete()
      .from(Notice)
      .where("expireAt IS NOT NULL")
      .andWhere("expireAt < NOW()")
      .execute();

    return result.affected || 0;
  }
}
