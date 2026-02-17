import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';
import logger from '../utils/logger';
import { getUserFromToken } from '../middlewares/rbac';
import { UserRepository } from '../repositories/UserRepository';
import { VivaRepository } from '../repositories/VivaReposittory';
import { VivaStatus } from '../entities/Viva';
import { param } from '../utils/param';

const userRepository = new UserRepository();
const vivaRepository = new VivaRepository();

export class VivaController {

  /**
   * 
   * FACULTY creates viva & auto-joins
   */
  public async createViva(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);
      if (!faculty || faculty.role !== 'faculty') {
        return res.status(403).json({ message: 'Only faculty can start viva' });
      }

      const { studentId, subjectId, durationMinutes } = req.body;

      // ✅ validation
      if (!studentId || !subjectId || !durationMinutes) {
        return res.status(400).json({
          message: 'studentId, subjectId and durationMinutes are required',
        });
      }

      const student = await userRepository.findById(studentId);
      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }

      // (Optional) validate subject exists
      // const subject = await subjectRepository.findById(subjectId);
      // if (!subject) return res.status(404).json({ message: 'Subject not found' });

      const roomName = `viva_${uuidv4()}`;
      const startedAt = dayjs();
      const expiresAt = startedAt.add(durationMinutes, 'minute');

      const viva = await vivaRepository.createViva({
        facultyId: faculty.id,
        studentId: student.id,
        subjectId, // ✅ stored here
        roomName,
        startedAt: startedAt.toDate(),
        expiresAt: expiresAt.toDate(),
        status: VivaStatus.IN_PROGRESS,
        facultyJoined: true,
      });

      logger.info('Viva started', {
        vivaId: viva.id,
        facultyId: faculty.id,
        studentId: student.id,
        subjectId,
      });

      return res.status(201).json({
        message: 'Viva started successfully',
        data: {
          id: viva.id,
          roomName: viva.roomName,
          subjectId: viva.subjectId,
          expiresAt: viva.expiresAt,
          // jitsiUrl: `https://meet.jit.si/${viva.roomName}`,
        },
      });

    } catch (error) {
      logger.error('Error creating viva', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * STUDENT dashboard – active viva list
   */
  public async getStudentViva(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const student = await userRepository.findByKeycloakId(keycloakId);
      if (!student || student.role !== 'student') {
        return res.status(403).json({ message: 'Only students allowed' });
      }

      const vivas = await vivaRepository.findActiveByStudentId(student.id);
      const now = dayjs();

      const active = vivas.filter(v =>
        now.isBefore(dayjs(v.expiresAt))
      );

      return res.status(200).json({
        message: 'Active viva sessions',
        count: active.length,
        data: active,
      });

    } catch (error) {
      logger.error('Error fetching student vivas', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * JOIN viva (faculty or student)
   */
  public async joinViva(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);

      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      const viva = await vivaRepository.findById(id);

      if (!viva) {
        return res.status(404).json({ message: 'Viva not found' });
      }

      const now = dayjs();
      if (now.isAfter(dayjs(viva.expiresAt))) {
        await vivaRepository.expireViva(viva.id);
        return res.status(403).json({ message: 'Viva expired' });
      }

      if (![viva.facultyId, viva.studentId].includes(user!.id)) {
        return res.status(403).json({ message: 'Access denied' });
      }

      if (user!.id === viva.studentId && !viva.studentJoined) {
        await vivaRepository.markStudentJoined(viva.id);
      }

      return res.status(200).json({
        message: 'Join allowed',
        roomName: viva.roomName,
        // jitsiUrl: `https://meet.jit.si/${viva.roomName}`,
        expiresAt: viva.expiresAt,
      });

    } catch (error) {
      logger.error('Error joining viva', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  /**
   * END viva (faculty only)
   */
  public async endViva(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);

      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user || user.role !== 'faculty') {
        return res.status(403).json({ message: 'Only faculty can end viva' });
      }

      const viva = await vivaRepository.findById(id);
      if (!viva) {
        return res.status(404).json({ message: 'Viva not found' });
      }

      if (viva.facultyId !== user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }

      await vivaRepository.endViva(viva.id);

      logger.info('Viva ended by faculty', {
        vivaId: viva.id,
        facultyId: user.id,
      });

      return res.status(200).json({
        message: 'Viva ended successfully',
      });

    } catch (error) {
      logger.error('Error ending viva', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  public async createScheduleForVivaStudent(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);
      if (!faculty || faculty.role !== 'faculty') {
        return res.status(403).json({ message: 'Only faculty can create viva schedule' });
      }

      const {
        studentId,
        subjectId,
        scheduledDate,
        scheduledTime,
        message,
        description,
        departmentId,
        collegeId,
        universityId
      } = req.body;

      // Validate required fields
      if (!studentId || !subjectId || !scheduledDate || !scheduledTime || !message || !description) {
        return res.status(400).json({
          message: 'studentId, subjectId, scheduledDate, scheduledTime, message, and description are required'
        });
      }

      // Validate student exists and is a student
      const student = await userRepository.findById(studentId);
      if (!student) {
        return res.status(404).json({ message: 'Student not found' });
      }

      if (student.role !== 'student') {
        return res.status(400).json({ message: 'The provided user is not a student' });
      }

      // Validate scheduled date and time is in the future
      const scheduleDateTime = new Date(`${scheduledDate} ${scheduledTime}`);
      if (scheduleDateTime <= new Date()) {
        return res.status(400).json({
          message: 'Scheduled date and time must be in the future'
        });
      }

      // Create viva schedule
      const vivaSchedule = await vivaRepository.createVivaSchedule({
        facultyId: faculty.id,
        studentId,
        subjectId,
        scheduledDate: new Date(scheduledDate),
        scheduledTime,
        message,
        description,
        departmentId: departmentId || faculty.departmentId,
        collegeId: collegeId || faculty.collegeId,
        universityId: universityId || faculty.universityId,
        isActive: 1
      });

      logger.info('Viva schedule created successfully', {
        scheduleId: vivaSchedule.id,
        facultyEmail: faculty.email,
        studentEmail: student.email,
        scheduledDate,
        scheduledTime
      });

      return res.status(201).json({
        message: 'Viva schedule created successfully',
        data: vivaSchedule
      });

    } catch (error) {
      logger.error('Error creating viva schedule', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  public async getVivaScheduleForStudent(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const student = await userRepository.findByKeycloakId(keycloakId);
      if (!student || student.role !== 'student') {
        return res.status(403).json({ message: 'Only students can access this endpoint' });
      }

      if (!student.departmentId) {
        return res.status(400).json({ message: 'Student department not found' });
      }

      // Get upcoming schedules for student's department
      const schedules = await vivaRepository.findUpcomingSchedules(student.id);

      logger.info('Viva schedules fetched for student', {
        studentEmail: student.email,
        departmentId: student.departmentId,
        count: schedules.length
      });

      return res.status(200).json({
        message: 'Viva schedules retrieved successfully',
        count: schedules.length,
        data: schedules
      });

    } catch (error) {
      logger.error('Error fetching viva schedules for student', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  public async getVivaScheduleForFaculty(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);
      if (!faculty || faculty.role !== 'faculty') {
        return res.status(403).json({ message: 'Only faculty can access this endpoint' });
      }

      // Parse pagination parameters from query
      const { page, limit } = req.query;
      const pageNum = page ? parseInt(page as string, 10) : undefined;
      const limitNum = limit ? parseInt(limit as string, 10) : undefined;

      // Validate pagination parameters
      if ((pageNum !== undefined && pageNum < 1) || (limitNum !== undefined && limitNum < 1)) {
        return res.status(400).json({ message: 'Page and limit must be positive numbers' });
      }

      // Get schedules created by this faculty
      const result = await vivaRepository.findSchedulesByFaculty(faculty.id, pageNum, limitNum);

      logger.info('Viva schedules fetched for faculty', {
        facultyEmail: faculty.email,
        count: result.schedules.length,
        total: result.total,
        page: pageNum,
        limit: limitNum
      });

      // Return paginated response
      if (pageNum !== undefined && limitNum !== undefined) {
        return res.status(200).json({
          message: 'Viva schedules retrieved successfully',
          data: result.schedules,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total: result.total,
            totalPages: Math.ceil(result.total / limitNum)
          }
        });
      }

      // Return all schedules without pagination
      return res.status(200).json({
        message: 'Viva schedules retrieved successfully',
        count: result.total,
        data: result.schedules
      });

    } catch (error) {
      logger.error('Error fetching viva schedules for faculty', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  public async getVivaHistoryForFaculty(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);
      if (!faculty || faculty.role !== 'faculty') {
        return res.status(403).json({ message: 'Only faculty can access this endpoint' });
      }

      // Parse pagination parameters from query
      const { page, limit } = req.query;
      const pageNum = page ? parseInt(page as string, 10) : undefined;
      const limitNum = limit ? parseInt(limit as string, 10) : undefined;

      // Validate pagination parameters
      if ((pageNum !== undefined && pageNum < 1) || (limitNum !== undefined && limitNum < 1)) {
        return res.status(400).json({ message: 'Page and limit must be positive numbers' });
      }

      // Get all viva sessions created by this faculty
      const result = await vivaRepository.findByFacultyId(faculty.id, pageNum, limitNum);

      logger.info('Viva history fetched for faculty', {
        facultyEmail: faculty.email,
        facultyId: faculty.id,
        count: result.vivas.length,
        total: result.total,
        page: pageNum,
        limit: limitNum
      });

      // Return paginated response
      if (pageNum !== undefined && limitNum !== undefined) {
        return res.status(200).json({
          message: 'Viva history retrieved successfully',
          data: result.vivas,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total: result.total,
            totalPages: Math.ceil(result.total / limitNum)
          }
        });
      }

      // Return all vivas without pagination
      return res.status(200).json({
        message: 'Viva history retrieved successfully',
        count: result.total,
        data: result.vivas
      });

    } catch (error) {
      logger.error('Error fetching viva history for faculty', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  public async getOngoingVivaForFaculty(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);
      if (!faculty || faculty.role !== 'faculty') {
        return res.status(403).json({ message: 'Only faculty can access this endpoint' });
      }

      // Parse pagination parameters from query
      const { page, limit } = req.query;
      const pageNum = page ? parseInt(page as string, 10) : undefined;
      const limitNum = limit ? parseInt(limit as string, 10) : undefined;

      // Validate pagination parameters
      if ((pageNum !== undefined && pageNum < 1) || (limitNum !== undefined && limitNum < 1)) {
        return res.status(400).json({ message: 'Page and limit must be positive numbers' });
      }

      // Get all viva sessions created by this faculty
      const result = await vivaRepository.findOngoingViva(faculty.id, pageNum, limitNum);

      logger.info('Viva ongoing fetched for faculty', {
        facultyEmail: faculty.email,
        facultyId: faculty.id,
        count: result.vivas.length,
        total: result.total,
        page: pageNum,
        limit: limitNum
      });

      // Return paginated response
      if (pageNum !== undefined && limitNum !== undefined) {
        return res.status(200).json({
          message: 'Viva ongoing retrieved successfully',
          data: result.vivas,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total: result.total,
            totalPages: Math.ceil(result.total / limitNum)
          }
        });
      }

      // Return all vivas without pagination
      return res.status(200).json({
        message: 'Viva history retrieved successfully',
        count: result.total,
        data: result.vivas
      });

    } catch (error) {
      logger.error('Error fetching viva history for faculty', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
}