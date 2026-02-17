import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Test, TestStatus } from '../entities/Test';

export class TestRepository {
  private repository: Repository<Test>;

  constructor() {
    this.repository = AppDataSource.getRepository(Test);
  }

  /** CREATE TEST */
  async create(data: Partial<Test>): Promise<Test> {
    const test = this.repository.create(data);
    return await this.repository.save(test);
  }

  /** FIND BY ID */
  async findById(id: string): Promise<Test | null> {
    return await this.repository.findOne({
      where: { id },
    });
  }

  /** FIND MULTIPLE TESTS BY IDs */
  async findByIds(ids: string[]): Promise<Test[]> {
    if (ids.length === 0) return [];
    return await this.repository.findByIds(ids);
  }

  /** FIND BY SUBJECT */
  async findBySubject(subjectId: string): Promise<Test[]> {
    return await this.repository.find({
      where: { subjectId },
    });
  }

  async update(id: string, data: Partial<Test>): Promise<Test | null> {
    await this.repository.update({ id }, data);
    return await this.findById(id);
  }

  async findByFaculty(facultyId: string, status?: TestStatus): Promise<Test[]> {
    const query = this.repository.createQueryBuilder('test')
      .where('test.createdBy = :facultyId', { facultyId })
      .orderBy('test.createdAt', 'DESC');

    if (status) {
      query.andWhere('test.status = :status', { status });
    }

    return await query.getMany();
  }

  async findForStudent(division: string, semester: string, year?: number, status?: TestStatus): Promise<Test[]> {
    const query = this.repository.createQueryBuilder('test')
      .leftJoinAndSelect('test.subject', 'subject')
      .where('test.division = :division', { division })
      .andWhere('test.semester = :semester', { semester })
      .orderBy('test.createdAt', 'DESC');

    if (year) {
      query.andWhere('test.year = :year', { year });
    }

    if (status) {
      query.andWhere('test.status = :status', { status });
    }

    return await query.getMany();
  }

  /** DELETE TEST */
  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
  }

}
