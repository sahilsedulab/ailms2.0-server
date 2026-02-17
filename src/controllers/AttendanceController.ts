import { Request, Response } from 'express';
import { AttendanceService } from '../services/AttendanceService';
import logger from '../utils/logger';
import { getUserFromToken } from '../middlewares/rbac';
import { UserRepository } from '../repositories/UserRepository';
import { RBACHelper } from '../utils/rbacHelper';
import { param } from '../utils/param';
import { LectureRepository } from '../repositories/LectureRepository';
import { AttendanceRepository } from '../repositories/AttendanceRepository';
import { User } from '../entities/User';

const lectureRepository = new LectureRepository();


const userRepository = new UserRepository();

export class AttendanceController {
    /**
     * Mark attendance for a student
     * POST /api/attendance/mark
     */
    static async markAttendance(req: Request, res: Response): Promise<void> {
        try {
            // 1. Only accept what the user chooses (lecture, status, remarks)
            const { lectureId, status, remarks } = req.body;
            const studentId = req.user?.id;
            console.log("Student id:",studentId)

            if (!studentId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            if (!lectureId || !status) {
                res.status(400).json({ message: 'Lecture ID and status are required' });
                return;
            }

            if (!['present', 'absent', 'late'].includes(status)) {
                res.status(400).json({ message: 'Invalid status. Must be present, absent, or late' });
                return;
            }

            // 2. Generate Time Data on the Server
            const now = new Date(); // The absolute source of truth
            
            // Format Date as YYYY-MM-DD
            const currentDate = now.toISOString().split('T')[0]; 
            
            // Format Month as 'January', 'February', etc.
            const currentMonth = now.toLocaleString('default', { month: 'long' });
            
            // Format Time as HH:MM (24-hour format)
            const currentTime = now.toTimeString().slice(0, 5); 

            // 3. Pass these server-generated values to the service
            const attendance = await AttendanceService.markAttendance(
                studentId,
                lectureId,
                status,
                remarks,
                currentDate, 
                currentMonth,
                currentTime  
            );

            logger.info(`Attendance marked by student ${studentId} for lecture ${lectureId}`);
            res.status(201).json({
                message: 'Attendance marked successfully',
                data: attendance,
            });
        } catch (error: any) {
            logger.error('Error marking attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to mark attendance' });
        }
    }

    /**
     * Update attendance status
     * PUT /api/attendance/:id
     */
    static async updateAttendance(req: Request, res: Response): Promise<void> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const id = param(req.params.id);
            const { status, remarks } = req.body;

            if (!status) {
                res.status(400).json({ message: 'Status is required' });
                return;
            }

            if (!['present', 'absent', 'late'].includes(status)) {
                res.status(400).json({ message: 'Invalid status. Must be present, absent, or late' });
                return;
            }

            // Get the attendance record to check ownership
            const existingAttendance = await AttendanceService.getAttendanceById(id);
            if (!existingAttendance) {
                res.status(404).json({ message: 'Attendance record not found' });
                return;
            }

            // Check if user can modify this attendance
            // Students can only modify their own, Faculty/HOD can modify any in their scope
            const canModify = 
                currentUser.id === existingAttendance.studentId || 
                RBACHelper.isAdmin(currentUser);

            if (!canModify) {
                res.status(403).json({ 
                    message: 'Access denied: You can only update your own attendance' 
                });
                return;
            }

            const attendance = await AttendanceService.updateAttendance(id, status, remarks);

            logger.info(`Attendance ${id} updated by ${currentUser.email}`);
            res.status(200).json({
                message: 'Attendance updated successfully',
                data: attendance,
            });
        } catch (error: any) {
            logger.error('Error updating attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to update attendance' });
        }
    }

    /**
     * Verify attendance by faculty
     * POST /api/attendance/:id/verify
     */
    static async verifyAttendance(req: Request, res: Response): Promise<void> {
        try {
            const id = param(req.params.id);
            const facultyId = req.user?.id;

            if (!facultyId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            const attendance = await AttendanceService.verifyAttendance(id, facultyId);

            logger.info(`Attendance ${id} verified by faculty ${facultyId}`);
            res.status(200).json({
                message: 'Attendance verified successfully',
                data: attendance,
            });
        } catch (error: any) {
            logger.error('Error verifying attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to verify attendance' });
        }
    }

    /**
     * Get attendance for a lecture
     * GET /api/attendance/lecture/:lectureId
     */
    static async getLectureAttendance(req: Request, res: Response): Promise<void> {
        try {
            const lectureId = param(req.params.lectureId);

            const attendances = await AttendanceService.getLectureAttendance(lectureId);

            res.status(200).json({
                message: 'Lecture attendance retrieved successfully',
                data: attendances,
            });
        } catch (error: any) {
            logger.error('Error getting lecture attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to get lecture attendance' });
        }
    }

    /**
 * Get lecture attendance with ALL students
 * GET /api/attendance/lecture/:lectureId/all
 */
static async getLectureAttendanceWithAllStudents(req: Request, res: Response): Promise<void> {
    try {
        const lectureId = param(req.params.lectureId);

        const attendances = await AttendanceService.getLectureAttendanceWithAllStudents(lectureId);

        res.status(200).json({
            message: 'Lecture attendance (all students) retrieved successfully',
            data: attendances,
        });
    } catch (error: any) {
        logger.error('Error getting lecture attendance with all students:', error);
        res.status(400).json({ message: error.message || 'Failed to get lecture attendance' });
    }
}



    /**
     * Get attendance for a student
     * GET /api/attendance/student/:studentId
     */
    static async getStudentAttendance(req: Request, res: Response): Promise<void> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const studentId = param(req.params.studentId);

            // Get the target student
            const targetStudent = await userRepository.findById(studentId);
            if (!targetStudent) {
                res.status(404).json({ message: 'Student not found' });
                return;
            }

            // Check if user can view this student's attendance
            if (!RBACHelper.canViewUser(currentUser, targetStudent)) {
                res.status(403).json({ 
                    message: 'Access denied: You cannot view this student\'s attendance' 
                });
                return;
            }

            const attendances = await AttendanceService.getStudentAttendance(studentId);

            res.status(200).json({
                message: 'Student attendance retrieved successfully',
                data: attendances,
            });
        } catch (error: any) {
            logger.error('Error getting student attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to get student attendance' });
        }
    }

    /**
     * Get my attendance (for logged-in student)
     * GET /api/attendance/my-attendance
     */
    static async getMyAttendance(req: Request, res: Response): Promise<void> {
        try {
            const studentId = req.user?.id;

            if (!studentId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            const attendances = await AttendanceService.getStudentAttendance(studentId);

            res.status(200).json({
                message: 'Your attendance retrieved successfully',
                data: attendances,
            });
        } catch (error: any) {
            logger.error('Error getting my attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to get your attendance' });
        }
    }

    /**
     * Get attendance statistics for a student in a subject
     * GET /api/attendance/stats/student/:studentId/subject/:subjectId
     */
    static async getStudentSubjectStats(req: Request, res: Response): Promise<void> {
        try {
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                res.status(401).json({ message: 'Unauthorized' });
                return;
            }

            const currentUser = await userRepository.findByKeycloakId(keycloakId);
            if (!currentUser) {
                res.status(404).json({ message: 'User not found' });
                return;
            }

            const studentId = param(req.params.studentId);
            const subjectId = param(req.params.subjectId);

            // Get the target student
            const targetStudent = await userRepository.findById(studentId);
            if (!targetStudent) {
                res.status(404).json({ message: 'Student not found' });
                return;
            }

            // Check if user can view this student's stats
            if (!RBACHelper.canViewUser(currentUser, targetStudent)) {
                res.status(403).json({ 
                    message: 'Access denied: You cannot view this student\'s statistics' 
                });
                return;
            }

            const stats = await AttendanceService.getStudentSubjectStats(studentId, subjectId);

            res.status(200).json({
                message: 'Student subject statistics retrieved successfully',
                data: stats,
            });
        } catch (error: any) {
            logger.error('Error getting student subject stats:', error);
            res.status(400).json({ message: error.message || 'Failed to get statistics' });
        }
    }

    /**
     * Get attendance statistics for a lecture
     * GET /api/attendance/stats/lecture/:lectureId
     */
    static async getLectureStats(req: Request, res: Response): Promise<void> {
        try {
            const lectureId = param(req.params.lectureId);

            const stats = await AttendanceService.getLectureStats(lectureId);

            res.status(200).json({
                message: 'Lecture statistics retrieved successfully',
                data: stats,
            });
        } catch (error: any) {
            logger.error('Error getting lecture stats:', error);
            res.status(400).json({ message: error.message || 'Failed to get statistics' });
        }
    }

    /**
     * Delete attendance record
     * DELETE /api/attendance/:id
     */
    static async deleteAttendance(req: Request, res: Response): Promise<void> {
        try {
            const id = param(req.params.id);

            await AttendanceService.deleteAttendance(id);

            logger.info(`Attendance ${id} deleted`);
            res.status(200).json({
                message: 'Attendance deleted successfully',
            });
        } catch (error: any) {
            logger.error('Error deleting attendance:', error);
            res.status(400).json({ message: error.message || 'Failed to delete attendance' });
        }
    }

    // AttendanceController.ts
static async getAttendanceSummary(req: Request, res: Response) {
    try {
        const studentId = req.user?.id;

        if (!studentId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const summary =
            await AttendanceService.getAttendanceSummary(studentId);

        res.status(200).json({
            message: 'Attendance summary fetched successfully',
            data: summary
        });
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
}

static async markFacultyAttendance(req: Request, res: Response) {
    try {
        const facultyId = req.user?.id;
        const { lectureId, status, remarks } = req.body;

        if (!facultyId) return res.status(401).json({ message: 'Unauthorized' });
        if (!lectureId) return res.status(400).json({ message: 'lectureId is required' });

        const attendance =
            await AttendanceService.markFacultyAttendance(
                facultyId,
                lectureId,
                status
            );

        res.status(201).json({
            message: 'Faculty attendance marked',
            data: attendance
        });
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
}

/**
 * Get HOD attendance summary (Faculty and Student)
 * GET /api/attendance/hod/summary
 */
static async getHODAttendanceSummary(req: Request, res: Response) {
    try {
        const hodId = req.user?.id;

        if (!hodId) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        const summary = await AttendanceService.getHODAttendanceSummary(hodId);

        res.status(200).json({
            message: 'HOD attendance summary retrieved successfully',
            data: summary
        });
    } catch (error: any) {
        res.status(400).json({ message: error.message });
    }
}

}


