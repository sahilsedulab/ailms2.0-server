import { Request, Response } from "express";
import logger from "../utils/logger";
import { CourseRepository } from "../repositories/CourseRepository";
import { DepartmentRepository } from "../repositories/OrganizationRepository";
import { UserRepository } from "../repositories/UserRepository";
import { getUserFromToken } from "../middlewares/rbac";
import { RBACHelper } from "../utils/rbacHelper";
import { deleteFile, getFileUrl } from "../config/multer.config";
import { getRelativeFilePath, deleteFileByRelativePath } from "../utils/uploadPaths";
import path from "path";
import { param } from "../utils/param";

const courseRepository = new CourseRepository();
const departmentRepository = new DepartmentRepository();
const userRepository = new UserRepository();

export class CourseController {

  /**
   * Create a new course (HOD only)
   * POST /api/courses
   */
  public async createCourse(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const creator = await userRepository.findByKeycloakId(keycloakId);
      if (!creator) {
        // Clean up uploaded file if exists
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(404).json({ message: 'User not found' });
      }

      const {
        code,
        name,
        description,
        credits,
        duration,
        departmentId,
      } = req.body;

      // Validate required fields
      if (!code || !name || !departmentId) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(400).json({
          message: "code, name, and departmentId are required",
        });
      }

      // Check if course code already exists
      const existingCourse = await courseRepository.findByCode(code);
      if (existingCourse) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(409).json({
          message: "Course code already exists",
        });
      }

      // Check department exists
      const department = await departmentRepository.findById(departmentId);
      if (!department) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(404).json({ message: "Department not found" });
      }

      // Verify user has access to this department
      if (!RBACHelper.canAccessContent(creator, { 
        universityId: department.universityId, 
        collegeId: department.collegeId, 
        departmentId: department.id 
      })) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(403).json({ 
          message: "Access denied: You cannot create courses for this department" 
        });
      }

      // Handle syllabus PDF upload
      let syllabusPdfPath: string | undefined;
      if (req.file) {
        syllabusPdfPath = getRelativeFilePath('syllabus-pdfs', req.file.filename);
      }

      // Create course
      const course = await courseRepository.create({
        code,
        name,
        description,
        credits: credits ? parseInt(credits) : undefined,
        duration,
        syllabusPdfPath,
        departmentId,
        universityId: department.universityId,
        collegeId: department.collegeId,
        createdById: creator.id,
        createdByRole: creator.role as "hod" | "college_admin" | "university_admin" | "super_admin",
      });

      logger.info('Course created successfully', {
        courseId: course.id,
        code: course.code,
        name: course.name,
        creatorEmail: creator.email,
        departmentId,
        hasSyllabus: !!syllabusPdfPath
      });

      return res.status(201).json({ 
        message: "Course created successfully", 
        data: {
          ...course,
          syllabusPdfUrl: syllabusPdfPath ? getFileUrl(req, syllabusPdfPath) : null
        }
      });

    } catch (error) {
      logger.error("Error creating course", error);
      // Clean up uploaded file on error
      if (req.file) {
        deleteFile(req.file.path);
      }
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Get courses by department
   * GET /api/courses/department/:departmentId
   */
  public async getCoursesByDepartment(req: Request, res: Response): Promise<Response> {
    try {
      const departmentId = param(req.params.departmentId);
      const { includeInactive } = req.query;

      if (!departmentId) {
        return res.status(400).json({ message: "departmentId is required" });
      }

      const department = await departmentRepository.findById(departmentId);
      if (!department) {
        return res.status(404).json({ message: "Department not found" });
      }

      // If includeInactive is true, fetch both active and inactive courses
      let courses: any[] = [];
      if (includeInactive === 'true') {
        const activeCourses = await courseRepository.findByDepartment(departmentId, true);
        const inactiveCourses = await courseRepository.findByDepartment(departmentId, false);
        courses = [...activeCourses, ...inactiveCourses];
      } else {
        courses = await courseRepository.findByDepartment(departmentId, true);
      }

      // Add full URLs for syllabus PDFs
      const coursesWithUrls = courses.map(course => ({
        ...course,
        syllabusPdfUrl: course.syllabusPdfPath ? getFileUrl(req, course.syllabusPdfPath) : null
      }));

      return res.status(200).json({
        message: "Courses retrieved successfully",
        count: coursesWithUrls.length,
        data: coursesWithUrls,
      });

    } catch (error) {
      logger.error("Error fetching courses by department", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Get course by ID
   * GET /api/courses/:id
   */
  public async getCourseById(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);

      const course = await courseRepository.findById(id);
      if (!course) {
        return res.status(404).json({ message: "Course not found" });
      }

      return res.status(200).json({
        message: "Course retrieved successfully",
        data: {
          ...course,
          syllabusPdfUrl: course.syllabusPdfPath ? getFileUrl(req, course.syllabusPdfPath) : null
        },
      });

    } catch (error) {
      logger.error("Error fetching course by ID", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Update course (HOD only)
   * PUT /api/courses/:id
   */
  public async updateCourse(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      const id = param(req.params.id);

      if (!keycloakId) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const creator = await userRepository.findByKeycloakId(keycloakId);
      if (!creator) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(404).json({ message: 'User not found' });
      }

      const course = await courseRepository.findById(id);
      if (!course) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(404).json({ message: "Course not found" });
      }

      // Verify user has access to this course's department
      if (!RBACHelper.canAccessContent(creator, { 
        universityId: course.universityId, 
        collegeId: course.collegeId, 
        departmentId: course.departmentId 
      })) {
        if (req.file) {
          deleteFile(req.file.path);
        }
        return res.status(403).json({ 
          message: "Access denied: You cannot update this course" 
        });
      }

      const {
        code,
        name,
        description,
        credits,
        duration,
      } = req.body;

      // Check if new code conflicts with existing course
      if (code && code !== course.code) {
        const existingCourse = await courseRepository.findByCode(code);
        if (existingCourse) {
          if (req.file) {
            deleteFile(req.file.path);
          }
          return res.status(409).json({
            message: "Course code already exists",
          });
        }
      }

      // Handle syllabus PDF upload
      let syllabusPdfPath = course.syllabusPdfPath;
      if (req.file) {
        // Delete old PDF if exists
        if (course.syllabusPdfPath) {
          deleteFileByRelativePath(course.syllabusPdfPath);
        }
        syllabusPdfPath = getRelativeFilePath('syllabus-pdfs', req.file.filename);
      }

      // Update course
      const updatedCourse = await courseRepository.update(id, {
        code: code || course.code,
        name: name || course.name,
        description: description !== undefined ? description : course.description,
        credits: credits ? parseInt(credits) : course.credits,
        duration: duration !== undefined ? duration : course.duration,
        syllabusPdfPath,
      });

      logger.info('Course updated successfully', {
        courseId: id,
        updatedBy: creator.email,
        hasSyllabus: !!syllabusPdfPath
      });

      return res.status(200).json({ 
        message: "Course updated successfully", 
        data: {
          ...updatedCourse,
          syllabusPdfUrl: updatedCourse?.syllabusPdfPath ? getFileUrl(req, updatedCourse.syllabusPdfPath) : null
        }
      });

    } catch (error) {
      logger.error("Error updating course", error);
      if (req.file) {
        deleteFile(req.file.path);
      }
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Delete course (HOD only)
   * DELETE /api/courses/:id
   */
  public async deleteCourse(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      const id = param(req.params.id);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const creator = await userRepository.findByKeycloakId(keycloakId);
      if (!creator) {
        return res.status(404).json({ message: 'User not found' });
      }

      const course = await courseRepository.findById(id);
      if (!course) {
        return res.status(404).json({ message: "Course not found" });
      }

      // Verify user has access to this course's department
      if (!RBACHelper.canAccessContent(creator, { 
        universityId: course.universityId, 
        collegeId: course.collegeId, 
        departmentId: course.departmentId 
      })) {
        return res.status(403).json({ 
          message: "Access denied: You cannot delete this course" 
        });
      }

      // Delete syllabus PDF if exists
      if (course.syllabusPdfPath) {
        const filePath = path.join(__dirname, '../../', course.syllabusPdfPath);
        deleteFile(filePath);
      }

      await courseRepository.delete(id);

      logger.info('Course deleted successfully', {
        courseId: id,
        deletedBy: creator.email
      });

      return res.status(200).json({ 
        message: "Course deleted successfully" 
      });

    } catch (error) {
      logger.error("Error deleting course", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Deactivate course (HOD only)
   * PATCH /api/courses/:id/deactivate
   */
  public async deactivateCourse(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      const id = param(req.params.id);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const creator = await userRepository.findByKeycloakId(keycloakId);
      if (!creator) {
        return res.status(404).json({ message: 'User not found' });
      }

      const course = await courseRepository.findById(id);
      if (!course) {
        return res.status(404).json({ message: "Course not found" });
      }

      // Verify user has access
      if (!RBACHelper.canAccessContent(creator, { 
        universityId: course.universityId, 
        collegeId: course.collegeId, 
        departmentId: course.departmentId 
      })) {
        return res.status(403).json({ 
          message: "Access denied" 
        });
      }

      await courseRepository.deactivate(id);

      logger.info('Course deactivated', {
        courseId: id,
        deactivatedBy: creator.email
      });

      return res.status(200).json({ 
        message: "Course deactivated successfully" 
      });

    } catch (error) {
      logger.error("Error deactivating course", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Activate course (HOD only)
   * PATCH /api/courses/:id/activate
   */
  public async activateCourse(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      const id = param(req.params.id);

      if (!keycloakId) {
        return res.status(401).json({ message: 'Unauthorized' });
      }

      const creator = await userRepository.findByKeycloakId(keycloakId);
      if (!creator) {
        return res.status(404).json({ message: 'User not found' });
      }

      const course = await courseRepository.findById(id);
      if (!course) {
        return res.status(404).json({ message: "Course not found" });
      }

      // Verify user has access
      if (!RBACHelper.canAccessContent(creator, { 
        universityId: course.universityId, 
        collegeId: course.collegeId, 
        departmentId: course.departmentId 
      })) {
        return res.status(403).json({ 
          message: "Access denied" 
        });
      }

      await courseRepository.activate(id);

      logger.info('Course activated', {
        courseId: id,
        activatedBy: creator.email
      });

      return res.status(200).json({ 
        message: "Course activated successfully" 
      });

    } catch (error) {
      logger.error("Error activating course", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  /**
   * Get subjects by course ID
   * GET /api/courses/:courseId/subjects
   */
  public async getSubjectsByCourse(req: Request, res: Response): Promise<Response> {
    try {
      const courseId = param(req.params.courseId);

      if (!courseId) {
        return res.status(400).json({ message: "courseId is required" });
      }

      const course = await courseRepository.findById(courseId);
      if (!course) {
        return res.status(404).json({ message: "Course not found" });
      }

      // Get subjects for this course
      const subjects = await courseRepository.getSubjectsByCourse(courseId);

      return res.status(200).json({
        message: "Subjects retrieved successfully",
        subjects: subjects || [],
      });

    } catch (error) {
      logger.error("Error fetching subjects by course", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
}
