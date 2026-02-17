import { AttendanceRepository } from '../repositories/AttendanceRepository';
import { Attendance } from '../entities/Attendance';
import { LectureRepository } from '../repositories/LectureRepository';
import { v4 as uuidv4 } from 'uuid';
import { UserRepository } from '../repositories/UserRepository';
import { User } from '../entities/User';

const lectureRepository = new LectureRepository();


const userRepository = new UserRepository();

export class AttendanceService {
    /**
     * Mark attendance for a student
     */
    static async markAttendance(
        studentId: string,
        lectureId: string,
        status: 'present' | 'absent' | 'late',
        remarks?: string,
        date?: string,
        month?: string,
        time?: string
    ): Promise<Attendance> {
        // Check if lecture exists
        const lectureRepo = new LectureRepository();
        const lecture = await lectureRepo.findById(lectureId);

        if (!lecture) {
            throw new Error('Lecture not found');
        }

        // Check if attendance already marked
        const existing = await AttendanceRepository.findByStudentAndLecture(studentId, lectureId);
        if (existing) {
            throw new Error('Attendance already marked for this lecture');
        }

        // Create attendance record
        const attendance = AttendanceRepository.create({
            id: uuidv4(),
            studentId,
            lectureId,
            status,
            markedAt: new Date(),
            remarks,
            date: date || new Date().toISOString().split('T')[0],
            month: month || new Date().toLocaleString('en-US', { month: 'long' }),
            time: time || new Date().toTimeString().split(' ')[0],
            isVerified: 0, // Changed from false to 0 (tinyint)
        });

        return await AttendanceRepository.save(attendance);
    }

    /**
     * Get attendance by ID
     */
    static async getAttendanceById(attendanceId: string): Promise<Attendance | null> {
        return await AttendanceRepository.findOne({ where: { id: attendanceId } });
    }

    static async getLectureAttendanceWithAllStudents(lectureId: string) {
            // 1. Get lecture
            const lecture = await lectureRepository.findById(lectureId);
            if (!lecture) throw new Error('Lecture not found');
    
            // 2. Get all students of that class
            const studentsResult = await userRepository.findAll({
                role: 'student',
                year: lecture.year,
                semester: lecture.semester,
                division: lecture.division,
                departmentId: lecture.departmentId
            });
            const students = studentsResult.users;
    
            // 3. Get marked attendance
            const attendances = await AttendanceRepository.findByLecture(lectureId);
    
            // 4. Map attendance
            const attendanceMap = new Map(
                attendances.map(a => [a.studentId, a])
            );
    
            // 5. Merge
            const result = students.map((student: User) => {
                const attendance = attendanceMap.get(student.id);
    
                if (attendance) return attendance;
    
                // default absent
                return {
                    id: null,
                    studentId: student.id,
                    lectureId,
                    status: 'absent',
                    date: lecture.lectureDate,
                    // month: lecture.month,
                    time: lecture.startTime,
                    markedAt: null,
                    remarks: null,
                    isVerified: 0,
                    student
                };
            });
    
            return result;
        }
    

    /**
     * Update attendance status (for corrections)
     */
    static async updateAttendance(
        attendanceId: string,
        status: 'present' | 'absent' | 'late',
        remarks?: string
    ): Promise<Attendance> {
        const attendance = await AttendanceRepository.findOne({ where: { id: attendanceId } });

        if (!attendance) {
            throw new Error('Attendance record not found');
        }

        attendance.status = status;
        if (remarks !== undefined) {
            attendance.remarks = remarks;
        }

        return await AttendanceRepository.save(attendance);
    }

    /**
     * Verify attendance by faculty
     */
    static async verifyAttendance(attendanceId: string, facultyId: string): Promise<Attendance> {
        const attendance = await AttendanceRepository.findOne({
            where: { id: attendanceId },
            relations: ['lecture']
        });

        if (!attendance) {
            throw new Error('Attendance record not found');
        }

        attendance.isVerified = 1; // Changed from true to 1 (tinyint)
        attendance.verifiedBy = facultyId;
        attendance.verifiedAt = new Date();

        return await AttendanceRepository.save(attendance);
    }

    /**
     * Get attendance for a lecture
     */
    static async getLectureAttendance(lectureId: string): Promise<Attendance[]> {
        return await AttendanceRepository.findByLecture(lectureId);
    }

    /**
     * Get attendance for a student
     */
    static async getStudentAttendance(studentId: string): Promise<Attendance[]> {
        return await AttendanceRepository.findByStudent(studentId);
    }

    /**
     * Get attendance statistics for a student in a subject
     */
    static async getStudentSubjectStats(studentId: string, subjectId: string) {
        return await AttendanceRepository.getStudentSubjectStats(studentId, subjectId);
    }

    /**
     * Get attendance statistics for a lecture
     */
    static async getLectureStats(lectureId: string) {
        return await AttendanceRepository.getLectureStats(lectureId);
    }

    /**
     * Delete attendance record
     */
    static async deleteAttendance(attendanceId: string): Promise<void> {
        const attendance = await AttendanceRepository.findOne({ where: { id: attendanceId } });

        if (!attendance) {
            throw new Error('Attendance record not found');
        }

        await AttendanceRepository.remove(attendance);
    }

    // AttendanceService.ts
static async getAttendanceSummary(studentId: string) {
    const { subjectWise, recent } =
        await AttendanceRepository.getAttendanceSummary(studentId);

    let totalAll = 0;
    let presentAll = 0;
    let lateAll = 0;

    const formattedSubjects = subjectWise.map((row: any) => {
        const total = Number(row.total);
        const present = Number(row.present);
        const late = Number(row.late);
        const absent = Number(row.absent);

        totalAll += total;
        presentAll += present;
        lateAll += late;

        return {
            subject: row.subject,
            total,
            present,
            late,
            absent,
            percentage: total > 0
                ? Math.round(((present + late) / total) * 100)
                : 0
        };
    });

    const overallPercentage = totalAll > 0
        ? Math.round(((presentAll + lateAll) / totalAll) * 100)
        : 0;

    const status =
        overallPercentage >= 75
            ? 'Eligible for Exams'
            : 'Not Eligible for Exams';

    return {
        overallPercentage,
        status,
        subjectWise: formattedSubjects,
        recent
    };
}

static async markFacultyAttendance(
    facultyId: string,
    lectureId: string,
    status: 'present' | 'absent' | 'late'
) {
    const now = new Date();

    // Get lecture details to validate time
    const lectureRepo = new LectureRepository();
    const lecture = await lectureRepo.findById(lectureId);

    if (!lecture) {
        throw new Error('Lecture not found');
    }

    // Validate that attendance can only be marked during lecture time
    const currentTime = now.getHours() * 60 + now.getMinutes(); // Current time in minutes
    const [startHour, startMinute] = lecture.startTime.split(':').map(Number);
    const [endHour, endMinute] = lecture.endTime.split(':').map(Number);
    
    const lectureStartTime = startHour * 60 + startMinute;
    const lectureEndTime = endHour * 60 + endMinute;

    // Allow marking 15 minutes before start until end of lecture
    if (currentTime < lectureStartTime - 15 || currentTime > lectureEndTime) {
        throw new Error('Attendance can only be marked during lecture time (15 minutes before start until end)');
    }

    const existing = await AttendanceRepository.findOne({
        where: { facultyId, lectureId }
    });

    if (existing) throw new Error('Already marked');

    const attendance = AttendanceRepository.create({
        id: uuidv4(),
        studentId: null,
        facultyId,
        lectureId,
        status,
        date: now.toISOString().split('T')[0],
        time: now.toTimeString().slice(0,5),
        month: now.toLocaleString('en-US', { month: 'long' }),
        markedAt: now,
        isVerified: 1   // auto-verified
    });

    return await AttendanceRepository.save(attendance);
}

static async getHODAttendanceSummary(hodId: string) {
    try {
        // Get all attendance records
        const allAttendances = await AttendanceRepository.find({
            relations: ['student', 'faculty', 'lecture', 'lecture.subject']
        });

        // Separate student and faculty attendance
        const studentAttendances = allAttendances.filter(a => a.studentId && !a.facultyId);
        const facultyAttendances = allAttendances.filter(a => a.facultyId && !a.studentId);

        // Calculate student statistics
        const studentStats = {
            total: studentAttendances.length,
            present: studentAttendances.filter(a => a.status === 'present').length,
            late: studentAttendances.filter(a => a.status === 'late').length,
            absent: studentAttendances.filter(a => a.status === 'absent').length,
            percentage: studentAttendances.length > 0 
                ? Math.round(((studentAttendances.filter(a => a.status === 'present' || a.status === 'late').length) / studentAttendances.length) * 100)
                : 0
        };

        // Calculate faculty statistics
        const facultyStats = {
            total: facultyAttendances.length,
            present: facultyAttendances.filter(a => a.status === 'present').length,
            late: facultyAttendances.filter(a => a.status === 'late').length,
            absent: facultyAttendances.filter(a => a.status === 'absent').length,
            percentage: facultyAttendances.length > 0 
                ? Math.round(((facultyAttendances.filter(a => a.status === 'present' || a.status === 'late').length) / facultyAttendances.length) * 100)
                : 0
        };

        // Get unique students and faculty
        const uniqueStudents = new Set(studentAttendances.map(a => a.studentId)).size;
        const uniqueFaculty = new Set(facultyAttendances.map(a => a.facultyId)).size;

        // Get subject-wise breakdown
        const subjectMap = new Map();
        studentAttendances.forEach(attendance => {
            const subjectId = attendance.lecture?.subject?.id || 'unknown';
            const subjectName = attendance.lecture?.subject?.name || 'Unknown Subject';
            
            if (!subjectMap.has(subjectId)) {
                subjectMap.set(subjectId, {
                    subjectId,
                    subjectName,
                    studentAttendance: { total: 0, present: 0, late: 0, absent: 0 },
                    facultyAttendance: { total: 0, present: 0, late: 0, absent: 0 }
                });
            }
            
            const subject = subjectMap.get(subjectId);
            subject.studentAttendance.total++;
            if (attendance.status === 'present') subject.studentAttendance.present++;
            else if (attendance.status === 'late') subject.studentAttendance.late++;
            else subject.studentAttendance.absent++;
        });

        facultyAttendances.forEach(attendance => {
            const subjectId = attendance.lecture?.subject?.id || 'unknown';
            const subjectName = attendance.lecture?.subject?.name || 'Unknown Subject';
            
            if (!subjectMap.has(subjectId)) {
                subjectMap.set(subjectId, {
                    subjectId,
                    subjectName,
                    studentAttendance: { total: 0, present: 0, late: 0, absent: 0 },
                    facultyAttendance: { total: 0, present: 0, late: 0, absent: 0 }
                });
            }
            
            const subject = subjectMap.get(subjectId);
            subject.facultyAttendance.total++;
            if (attendance.status === 'present') subject.facultyAttendance.present++;
            else if (attendance.status === 'late') subject.facultyAttendance.late++;
            else subject.facultyAttendance.absent++;
        });

        const subjectWiseStats = Array.from(subjectMap.values()).map(subject => ({
            ...subject,
            studentPercentage: subject.studentAttendance.total > 0 
                ? Math.round(((subject.studentAttendance.present + subject.studentAttendance.late) / subject.studentAttendance.total) * 100)
                : 0,
            facultyPercentage: subject.facultyAttendance.total > 0 
                ? Math.round(((subject.facultyAttendance.present + subject.facultyAttendance.late) / subject.facultyAttendance.total) * 100)
                : 0
        }));

        return {
            summary: {
                studentStats,
                facultyStats,
                uniqueStudents,
                uniqueFaculty
            },
            subjectWiseStats
        };
    } catch (error: any) {
        throw new Error(`Failed to get HOD attendance summary: ${error.message}`);
    }
}

}
