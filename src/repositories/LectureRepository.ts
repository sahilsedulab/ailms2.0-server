import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Lecture } from '../entities/Lecture';
import { v4 as uuidv4 } from 'uuid';
import { OnlineLecture } from '../entities/OnlineLectures';

export class LectureRepository {
    private repository: Repository<Lecture>;
    private onlinerepository: Repository<OnlineLecture>;

    constructor() {
        this.repository = AppDataSource.getRepository(Lecture);
        this.onlinerepository = AppDataSource.getRepository(OnlineLecture);
    }

    async create(lectureData: Partial<Lecture>): Promise<Lecture> {
        const lecture = this.repository.create({
            id: uuidv4(),
            ...lectureData
        });
        return await this.repository.save(lecture);
    }

    async findById(id: string): Promise<Lecture | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ['faculty', 'subject', 'department', 'creator']
        });
    }

    async findAll(filters?: Partial<Lecture>): Promise<Lecture[]> {
        return await this.repository.find({
            where: filters,
            relations: ['faculty', 'subject', 'department'],
            order: { lectureDate: 'ASC', startTime: 'ASC', createdAt: 'DESC' }
        });
    }

    async findByDateRange(startDate: Date, endDate: Date, filters?: Partial<Lecture>): Promise<Lecture[]> {
        const queryBuilder = this.repository.createQueryBuilder('lecture')
            .leftJoinAndSelect('lecture.faculty', 'faculty')
            .leftJoinAndSelect('lecture.subject', 'subject')
            .leftJoinAndSelect('lecture.department', 'department')
            .where('lecture.lectureDate >= :startDate', { startDate })
            .andWhere('lecture.lectureDate <= :endDate', { endDate });

        if (filters) {
            Object.entries(filters).forEach(([key, value]) => {
                if (value !== undefined) {
                    queryBuilder.andWhere(`lecture.${key} = :${key}`, { [key]: value });
                }
            });
        }

        return await queryBuilder
            .orderBy('lecture.lectureDate', 'ASC')
            .addOrderBy('lecture.startTime', 'ASC')
            .getMany();
    }

    async checkConflicts(
        lectureDate: Date,
        departmentId: string,
        facultyId: string,
        year: string,
        week_day: string,
        semester: string,
        division: string,
        startTime: string,
        endTime: string,
        excludeLectureId?: string,
        location?: string
    ): Promise<Lecture[]> {

        const queryBuilder = this.repository.createQueryBuilder('lecture')
            .where('lecture.lectureDate = :lectureDate', { lectureDate })
            .andWhere('lecture.departmentId = :departmentId', { departmentId })
            .andWhere('lecture.facultyId = :facultyId', { facultyId })
            .andWhere(year ? 'lecture.year = :year' : '1=1', year ? { year } : {})
            .andWhere('lecture.week_day = :week_day', { week_day })
            .andWhere('lecture.semester = :semester', { semester })
            .andWhere('lecture.division = :division', { division })
            .andWhere(
                '(lecture.startTime < :endTime AND lecture.endTime > :startTime)',
                { startTime, endTime }
            );

        if (excludeLectureId) {
            queryBuilder.andWhere('lecture.id != :excludeLectureId', { excludeLectureId });
        }

        return await queryBuilder.getMany();
    }

    async update(id: string, lectureData: Partial<Lecture>): Promise<Lecture | null> {
        await this.repository.update(id, lectureData);
        return await this.findById(id);
    }

    async delete(id: string): Promise<void> {
        await this.repository.delete(id);
    }

    async findLecturesForHod(
        hodId?: string,
        year?: number,
        semester?: string,
        division?: string,
        week_day?: string
    ): Promise<Lecture[]> {
        const queryBuilder = this.repository.createQueryBuilder('lecture')
            .leftJoinAndSelect('lecture.faculty', 'faculty')
            .leftJoinAndSelect('lecture.subject', 'subject')
            .leftJoinAndSelect('lecture.department', 'department')
            .leftJoinAndSelect('lecture.creator', 'creator');

        // Add WHERE conditions based on provided parameters
        if (hodId) {
            queryBuilder.andWhere('lecture.createdBy = :hodId', { hodId });
        }

        if (year) {
            queryBuilder.andWhere('lecture.year = :year', { year });
        }

        if (semester) {
            queryBuilder.andWhere('lecture.semester = :semester', { semester });
        }

        if (division) {
            queryBuilder.andWhere('lecture.division = :division', { division });
        }

        if (week_day) {
            queryBuilder.andWhere('lecture.week_day = :week_day', { week_day });
        }

        return await queryBuilder
            .orderBy('lecture.lectureDate', 'ASC')
            .addOrderBy('lecture.startTime', 'ASC')
            .getMany();
    }

    async findLecturesForFaculty(facultyId: string): Promise<Lecture[]> {
        const queryBuilder = this.repository.createQueryBuilder('lecture')
            .leftJoinAndSelect('lecture.faculty', 'faculty')
            .leftJoinAndSelect('lecture.subject', 'subject')
            .leftJoinAndSelect('lecture.department', 'department')
            .leftJoinAndSelect('lecture.creator', 'creator');

        // Add WHERE conditions based on provided parameters
        if (facultyId) {
            queryBuilder.andWhere('lecture.facultyId = :facultyId', { facultyId });
        }

        return await queryBuilder
            .orderBy('lecture.lectureDate', 'ASC')
            .addOrderBy('lecture.startTime', 'ASC')
            .getMany();
    }

    async findLecturesForStudent(
        year: number,
        semester: string,
        division: string,
        departmentId?: string,
        week_day?: string,
        courseId?: string
    ): Promise<Lecture[]> {

        const queryBuilder = this.repository.createQueryBuilder('lecture')
            .leftJoinAndSelect('lecture.faculty', 'faculty')
            .leftJoinAndSelect('lecture.subject', 'subject')
            .leftJoinAndSelect('lecture.department', 'department')
            .leftJoinAndSelect('lecture.creator', 'creator')
            .leftJoinAndSelect('subject.course', 'course');

        // Mandatory filters (student ke liye compulsory)
        queryBuilder
            .andWhere('lecture.year = :year', { year })
            .andWhere('lecture.semester = :semester', { semester })
            .andWhere('lecture.division = :division', { division });

        // Optional filters
        // if (departmentId) {
        //     queryBuilder.andWhere('lecture.departmentId = :departmentId', { departmentId });
        // }

        if (week_day) {
            queryBuilder.andWhere('lecture.week_day = :week_day', { week_day });
        }

        // Filter by course if provided
        if (courseId) {
            queryBuilder.andWhere('subject.courseId = :courseId', { courseId });
        }

        return await queryBuilder
            .orderBy('lecture.lectureDate', 'ASC')
            .addOrderBy('lecture.startTime', 'ASC')
            .getMany();
    }

    async createOnlineLecture(onlineLectureData: Partial<OnlineLecture>): Promise<OnlineLecture> {
        const onlineLecture = this.onlinerepository.create({
            id: uuidv4(),
            ...onlineLectureData
        });
        return await this.onlinerepository.save(onlineLecture);
    }

    async findOnlineLectureById(id: string): Promise<OnlineLecture | null> {
        return await this.onlinerepository.findOne({
            where: { id },
            relations: ['lecture', 'lecture.faculty', 'lecture.subject', 'lecture.department']
        });
    }

    async findOnlineLecturesForStudent(
        year: number,
        semester: string,
        division: string,
        departmentId: string
    ): Promise<OnlineLecture[]> {
        const queryBuilder = this.onlinerepository.createQueryBuilder('onlineLecture')
            .leftJoinAndSelect('onlineLecture.lecture', 'lecture')
            .leftJoinAndSelect('lecture.faculty', 'faculty')
            .leftJoinAndSelect('lecture.subject', 'subject')
            .leftJoinAndSelect('lecture.department', 'department')
            .where('onlineLecture.expired = :expired', { expired: false })
            .andWhere('lecture.year = :year', { year })
            .andWhere('lecture.semester = :semester', { semester })
            .andWhere('lecture.division = :division', { division })
            .andWhere('lecture.departmentId = :departmentId', { departmentId });

        return await queryBuilder
            .orderBy('onlineLecture.createdAt', 'DESC')
            .getMany();
    }

    async findAllActiveOnlineLectures(): Promise<OnlineLecture[]> {
        return await this.onlinerepository.find({
            where: { expired: false },
            relations: ['lecture', 'lecture.faculty', 'lecture.subject', 'lecture.department'],
            order: { createdAt: 'DESC' }
        });
    }

    async updateOnlineLecture(id: string, onlineLectureData: Partial<OnlineLecture>): Promise<OnlineLecture | null> {
        await this.onlinerepository.update(id, onlineLectureData);
        return await this.findOnlineLectureById(id);
    }
    /**
    * Delete all expired online lectures
    */
    async deleteExpiredLectures(): Promise<number> {
        const result = await this.repository
            .createQueryBuilder()
            .delete()
            .from(OnlineLecture)
            .where("expired = :expired", { expired: true })
            .execute();

        return result.affected || 0;
    }
}