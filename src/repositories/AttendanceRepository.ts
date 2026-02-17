
import { Attendance } from '../entities/Attendance';
import AppDataSource from '../ormconfig';

export const AttendanceRepository = AppDataSource.getRepository(Attendance).extend({
    /**
     * Find attendance by student and lecture
     */
    async findByStudentAndLecture(studentId: string, lectureId: string): Promise<Attendance | null> {
        return this.findOne({
            where: { studentId, lectureId },
            relations: ['student', 'lecture', 'verifier'],
        });
    },

    /**
     * Get all attendance records for a lecture
     */
    async findByLecture(lectureId: string): Promise<Attendance[]> {
        return this.find({
            where: { lectureId },
            relations: ['student', 'lecture'],
            order: { markedAt: 'DESC' },
        });
    },

    /**
     * Get all attendance records for a student
     */
    async findByStudent(studentId: string): Promise<Attendance[]> {
        return this.find({
            where: { studentId },
            relations: ['lecture', 'lecture.subject', 'lecture.faculty'],
            order: { markedAt: 'DESC' },
        });
    },

    /**
     * Get attendance statistics for a student in a subject
     */
    async getStudentSubjectStats(studentId: string, subjectId: string) {
        const query = this.createQueryBuilder('attendance')
            .leftJoin('attendance.lecture', 'lecture')
            .where('attendance.studentId = :studentId', { studentId })
            .andWhere('lecture.subjectId = :subjectId', { subjectId });

        const total = await query.getCount();
        const present = await query.clone().andWhere('attendance.status = :status', { status: 'present' }).getCount();
        const late = await query.clone().andWhere('attendance.status = :status', { status: 'late' }).getCount();
        const absent = await query.clone().andWhere('attendance.status = :status', { status: 'absent' }).getCount();

        return {
            total,
            present,
            late,
            absent,
            percentage: total > 0 ? ((present + late) / total) * 100 : 0,
        };
    },

    /**
     * Get attendance statistics for a lecture
     */
    async getLectureStats(lectureId: string) {
        const query = this.createQueryBuilder('attendance')
            .where('attendance.lectureId = :lectureId', { lectureId });

        const total = await query.getCount();
        const present = await query.clone().andWhere('attendance.status = :status', { status: 'present' }).getCount();
        const late = await query.clone().andWhere('attendance.status = :status', { status: 'late' }).getCount();
        const absent = await query.clone().andWhere('attendance.status = :status', { status: 'absent' }).getCount();

        return {
            total,
            present,
            late,
            absent,
            attendanceRate: total > 0 ? ((present + late) / total) * 100 : 0,
        };
    },

    // AttendanceRepository.ts
async getAttendanceSummary(studentId: string) {
    // Subject-wise
    const subjectWise = await this.createQueryBuilder('a')
        .leftJoin('a.lecture', 'l')
        .leftJoin('l.subject', 's')
        .select([
            's.name as subject',
            'COUNT(*) as total',
            "SUM(a.status = 'present') as present",
            "SUM(a.status = 'late') as late",
            "SUM(a.status = 'absent') as absent"
        ])
        .where('a.studentId = :studentId', { studentId })
        .groupBy('s.id')
        .getRawMany();

    // Recent
    const recent = await this.createQueryBuilder('a')
        .leftJoin('a.lecture', 'l')
        .leftJoin('l.subject', 's')
        .select([
            'a.date as date',
            's.name as subject',
            'a.status as status'
        ])
        .where('a.studentId = :studentId', { studentId })
        .orderBy('a.date', 'DESC')
        .limit(10)
        .getRawMany();

    return { subjectWise, recent };
}

});
