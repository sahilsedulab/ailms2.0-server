import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Viva, VivaStatus } from '../entities/Viva';
import { VivaSchedule } from '../entities/VivaSchedule';

export class VivaRepository {
  private repository: Repository<Viva>;
  private vivaschedulerepository: Repository<VivaSchedule>;

  constructor() {
    this.repository = AppDataSource.getRepository(Viva);
    this.vivaschedulerepository = AppDataSource.getRepository(VivaSchedule);
  }

  async createViva(data: Partial<Viva>): Promise<Viva> {
    const viva = this.repository.create(data);
    return await this.repository.save(viva);
  }

  async findById(id: string): Promise<Viva | null> {
    return await this.repository.findOne({ where: { id } });
  }

  async findActiveByStudentId(studentId: string): Promise<Viva[]> {
    return await this.repository.find({
      where: {
        studentId,
        status: VivaStatus.IN_PROGRESS,
      },
      order: { createdAt: 'DESC' },
    });
  }

  async findByFacultyId(facultyId: string, page?: number, limit?: number): Promise<{ vivas: Viva[], total: number }> {
    const queryBuilder = this.repository
      .createQueryBuilder('viva')
      .leftJoinAndSelect('viva.subject', 'subject')
      .leftJoinAndSelect('viva.student', 'student')
      .select([
        'viva',
        'subject.id',
        'subject.name',
        'student.id',
        'student.fullname'
      ])
      .where('viva.facultyId = :facultyId', { facultyId })
      .andWhere('viva.status = :status', { status: VivaStatus.COMPLETED })
      .orderBy('viva.createdAt', 'DESC');

    // If pagination parameters are provided
    if (page !== undefined && limit !== undefined) {
      const skip = (page - 1) * limit;
      queryBuilder.skip(skip).take(limit);
    }

    const [vivas, total] = await queryBuilder.getManyAndCount();
    return { vivas, total };
  }

  async findOngoingViva(facultyId: string, page?: number, limit?: number): Promise<{ vivas: Viva[], total: number }> {
    const queryBuilder = this.repository
      .createQueryBuilder('viva')
      .leftJoinAndSelect('viva.subject', 'subject')
      .leftJoinAndSelect('viva.student', 'student')
      .select([
        'viva',
        'subject.id',
        'subject.name',
        'student.id',
        'student.fullname'
      ])
      .where('viva.facultyId = :facultyId', { facultyId })
      .andWhere('viva.status = :status', { status: VivaStatus.IN_PROGRESS })
      .orderBy('viva.createdAt', 'DESC');

    // If pagination parameters are provided
    if (page !== undefined && limit !== undefined) {
      const skip = (page - 1) * limit;
      queryBuilder.skip(skip).take(limit);
    }

    const [vivas, total] = await queryBuilder.getManyAndCount();
    return { vivas, total };
  }

  async markStudentJoined(id: string): Promise<void> {
    await this.repository.update(id, { studentJoined: true });
  }

  async expireViva(id: string, reason = 'Time expired'): Promise<void> {
    await this.repository.update(id, {
      status: VivaStatus.EXPIRED,
      closedReason: reason,
    });
  }

  async endViva(id: string, reason = 'Ended by faculty'): Promise<void> {
    await this.repository.update(id, {
      status: VivaStatus.COMPLETED,
      closedReason: reason,
    });
  }

  async findExpired(now: Date): Promise<Viva[]> {
    return await this.repository
      .createQueryBuilder('viva')
      .where('viva.status = :status', { status: VivaStatus.IN_PROGRESS })
      .andWhere('viva.expiresAt < :now', { now })
      .getMany();
  }

  // VivaSchedule methods
  async createVivaSchedule(data: Partial<VivaSchedule>): Promise<VivaSchedule> {
    const schedule = this.vivaschedulerepository.create(data);
    return await this.vivaschedulerepository.save(schedule);
  }

  async findScheduleById(id: string): Promise<VivaSchedule | null> {
    return await this.vivaschedulerepository.findOne({
      where: { id },
      relations: ['faculty', 'subject']
    });
  }

  async findSchedulesByFaculty(facultyId: string, page?: number, limit?: number): Promise<{ schedules: VivaSchedule[], total: number }> {
    const queryBuilder = this.vivaschedulerepository
      .createQueryBuilder('schedule')
      .leftJoinAndSelect('schedule.subject', 'subject')
      .leftJoinAndSelect('schedule.student', 'student')
      .select([
        'schedule',
        'subject.id',
        'subject.name',
        'student.id',
        'student.email',
        'student.fullname',
        'student.mobileNumber'
      ])
      .where('schedule.facultyId = :facultyId', { facultyId })
      .andWhere('schedule.isActive = :isActive', { isActive: 1 })
      .orderBy('schedule.scheduledDate', 'DESC')
      .addOrderBy('schedule.scheduledTime', 'DESC');

    // If pagination parameters are provided
    if (page !== undefined && limit !== undefined) {
      const skip = (page - 1) * limit;
      queryBuilder.skip(skip).take(limit);
    }

    const [schedules, total] = await queryBuilder.getManyAndCount();
    return { schedules, total };
  }

  async findSchedulesByDepartment(departmentId: string): Promise<VivaSchedule[]> {
    return await this.vivaschedulerepository.find({
      where: { departmentId, isActive: 1 },
      relations: ['faculty', 'subject'],
      order: { scheduledDate: 'ASC', scheduledTime: 'ASC' }
    });
  }

  async findUpcomingSchedules(id?: string): Promise<VivaSchedule[]> {
    const now = new Date();
    const today = now.toISOString().split('T')[0]; // Get current date in YYYY-MM-DD format
    const currentTime = now.toTimeString().split(' ')[0]; // Get current time in HH:MM:SS format

    const query = this.vivaschedulerepository
      .createQueryBuilder('schedule')
      .where('schedule.isActive = :isActive', { isActive: 1 })
      .andWhere(
        '(schedule.scheduledDate > :today OR (schedule.scheduledDate = :today AND schedule.scheduledTime >= :currentTime))',
        { today, currentTime }
      )
      .leftJoinAndSelect('schedule.faculty', 'faculty')
      .leftJoinAndSelect('schedule.subject', 'subject')
      .leftJoinAndSelect('schedule.student', 'student')
      .select([
        'schedule',
        'faculty.id',
        'faculty.fullname',
        'faculty.email',
        'subject.id',
        'subject.name',
        'student.id',
        'student.email',
        'student.fullname',
        'student.mobileNumber'
      ])
      .orderBy('schedule.scheduledDate', 'ASC')
      .addOrderBy('schedule.scheduledTime', 'ASC');

    if (id) {
      query.andWhere('schedule.studentId = :studentId', { studentId: id });
    }

    return await query.getMany();
  }

  async updateVivaSchedule(id: string, data: Partial<VivaSchedule>): Promise<VivaSchedule | null> {
    await this.vivaschedulerepository.update(id, data);
    return await this.findScheduleById(id);
  }

  async deleteVivaSchedule(id: string): Promise<void> {
    await this.vivaschedulerepository.update(id, { isActive: 0 });
  }
}
