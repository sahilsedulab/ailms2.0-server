import { Request, Response } from "express";
import { In } from "typeorm";
import logger from "../utils/logger";
import { NoticeAudience } from "../entities/Notice";
import { DepartmentRepository } from "../repositories/OrganizationRepository";
import { NoticeRepository } from "../repositories/NoticeRepository";
import { UserRepository } from "../repositories/UserRepository";
import { getUserFromToken } from "../middlewares/rbac";
import { RBACHelper } from "../utils/rbacHelper";
import { ActivityService } from "../services/ActivityService";

const departmentRepository = new DepartmentRepository();
const noticeRepository = new NoticeRepository();
const userRepository = new UserRepository();
const activityService = new ActivityService();

export class NoticeController {

  public async createNotice(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const creator = await userRepository.findByKeycloakId(keycloakId);
      if (!creator) {
        return res.status(404).json({ message: 'User not found' });
      }

      const {
        title,
        message,
        targetAudience,
        departmentId,
        universityId,
        collegeId,
        courseId,
        publishAt,
        expireAt,
      } = req.body;

      // 1️⃣ Basic validations
      if (!title || !message || !targetAudience || !departmentId || !universityId || !collegeId) {
        return res.status(400).json({
          message: "title, message, targetAudience, universityId, collegeId and departmentId are required",
        });
      }
      // 2️⃣ Validate targetAudience
      if (!Object.values(NoticeAudience).includes(targetAudience)) {
        return res.status(400).json({
          message: "Invalid targetAudience value",
        });
      }

      const department = await departmentRepository.findById(departmentId);
      if (!department) {
        return res.status(404).json({ message: "Department not found" });
      }

      if (!RBACHelper.canAccessContent(creator, {
        universityId: department.universityId,
        collegeId: department.collegeId,
        departmentId: department.id
      })) {
        return res.status(403).json({
          message: "Access denied: You cannot create notices for this department"
        });
      }

      // 5️⃣ Create notice
      const notice = await noticeRepository.create({
        title,
        message,
        targetAudience,
        departmentId,
        collegeId,
        universityId,
        courseId,
        createdById: creator.id,
        createdByRole: creator.role as "hod" | "college_admin" | "university_admin" | "super_admin",
        publishAt: publishAt ? new Date(publishAt) : null,
        expireAt: expireAt ? new Date(expireAt) : null,
      });

      logger.info('Notice created successfully', {
        noticeId: notice.id,
        title: notice.title,
        creatorEmail: creator.email,
        targetAudience,
        departmentId
      });

      // 6️⃣ Create activity for students in the department
      try {
        await activityService.createDepartmentNoticeActivity(
          creator.id,
          notice.id,
          departmentId
        );
      } catch (activityError) {
        logger.error('Error creating notice activity:', activityError);
        // Don't fail the notice creation if activity creation fails
      }

      return res.status(201).json({ message: "Notice created successfully", data: notice });

    } catch (error) {
      logger.error("Error creating notice", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getNotices(req: Request, res: Response): Promise<Response> {
    try {
      const { departmentId, audience } = req.query;

      if (!departmentId || !audience) {
        return res.status(400).json({ message: "departmentId and audience are required" });
      }

      // 1️⃣ Validate audience
      if (!Object.values(NoticeAudience).includes(audience as NoticeAudience)) {
        return res.status(400).json({ message: "Invalid audience value" });
      }

      // 2️⃣ Check department exists
      const department = await departmentRepository.findById(departmentId as string);
      if (!department) {
        return res.status(404).json({ message: "Department not found" });
      }

      // 3️⃣ Fetch notices
      const notices = await noticeRepository.findByDepartmentAndAudience(departmentId as string, audience as NoticeAudience);

      // 4️⃣ Filter publish / expiry date
      const now = new Date();

      const filteredNotices = notices.filter(notice => {
        const publishValid = !notice.publishAt || notice.publishAt <= now;

        const expireValid = !notice.expireAt || notice.expireAt >= now;

        return publishValid && expireValid;
      });

      return res.status(200).json({
        message: "Notices retrieved successfully",
        count: filteredNotices.length,
        data: filteredNotices,
      });

    } catch (error) {
      logger.error("Error fetching notices", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getHodAllNotices(req: Request, res: Response): Promise<Response> {
    try {
      const { universityId, collegeId, departmentId } = req.query;

      // Validation: At least one filter parameter is required
      if (!universityId && !collegeId && !departmentId) {
        return res.status(400).json({
          message: "At least one filter parameter is required: universityId, collegeId, or departmentId",
        });
      }

      // Build query conditions
      const where: any = {};

      if (universityId) {
        where.universityId = universityId as string;
      }

      if (collegeId) {
        where.collegeId = collegeId as string;
      }

      if (departmentId) {
        where.departmentId = departmentId as string;
      }

      // Fetch notices with filters
      const notices = await noticeRepository.findByFilters(where);

      // Validation: Check if notices exist
      if (!notices || notices.length === 0) {
        return res.status(404).json({
          message: "Notices not found",
        });
      }

      return res.status(200).json({
        message: "Notices retrieved successfully",
        count: notices.length,
        data: notices,
      });

    } catch (error) {
      logger.error("Error fetching all notices", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getFacultyNotices(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);
      if (!faculty) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Build query filters based on faculty's organization hierarchy
      const where: any = {
        isActive: 1,
        targetAudience: In([NoticeAudience.EVERYMONE, NoticeAudience.BOTH])
      };

      if (faculty.universityId) {
        where.universityId = faculty.universityId;
      }

      if (faculty.collegeId) {
        where.collegeId = faculty.collegeId;
      }

      if (faculty.departmentId) {
        where.departmentId = faculty.departmentId;
      }

      // Fetch notices with filters
      const notices = await noticeRepository.findByFilters(where);

      // Filter by publish and expiry dates
      const now = new Date();
      const filteredNotices = notices.filter(notice => {
        const publishValid = !notice.publishAt || notice.publishAt <= now;
        const expireValid = !notice.expireAt || notice.expireAt >= now;
        return publishValid && expireValid;
      });

      return res.status(200).json({
        message: "Faculty notices retrieved successfully",
        count: filteredNotices.length,
        data: filteredNotices,
      });

    } catch (error) {
      logger.error("Error fetching faculty notices", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getStudentNotices(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const student = await userRepository.findByKeycloakId(keycloakId);
      if (!student) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Build query filters based on student's organization hierarchy
      const where: any = {
        isActive: 1,
        targetAudience: In([NoticeAudience.EVERYMONE, NoticeAudience.BOTH, NoticeAudience.STUDENT])
      };

      if (student.universityId) {
        where.universityId = student.universityId;
      }

      if (student.collegeId) {
        where.collegeId = student.collegeId;
      }

      if (student.departmentId) {
        where.departmentId = student.departmentId;
      }

      // Fetch notices with filters
      const notices = await noticeRepository.findByFilters(where);

      // Filter by publish and expiry dates
      const now = new Date();
      const filteredNotices = notices.filter(notice => {
        const publishValid = !notice.publishAt || notice.publishAt <= now;
        const expireValid = !notice.expireAt || notice.expireAt >= now;
        return publishValid && expireValid;
      });

      // Further filter: if notice has a courseId, only include it if student is enrolled in that course
      const studentCourseId = student.courseId;
      const finalNotices = filteredNotices.filter(notice => {
        // If notice has no courseId, it's for all students in the department
        if (!notice.courseId) {
          return true;
        }
        // If notice has a courseId, only show it to students enrolled in that course
        return notice.courseId === studentCourseId;
      });

      return res.status(200).json({
        message: "Student notices retrieved successfully",
        count: finalNotices.length,
        data: finalNotices,
      });

    } catch (error) {
      logger.error("Error fetching student notices", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
