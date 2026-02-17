import { Request, Response } from "express";
import logger from "../utils/logger";
import { AssignmentSubmissionRepository } from "../repositories/AssignmentSubmissionRepository";
import { StudyMaterialRepository } from "../repositories/StudyMaterialRepository";
import { UserRepository } from "../repositories/UserRepository";
import { StudyMaterialType } from "../entities/StudyMaterial";
import { SubmissionStatus } from "../entities/AssignmentSubmission";
import { getUserFromToken } from "../middlewares/rbac";
import { RBACHelper } from "../utils/rbacHelper";
import { UserRole } from "../types/permissions.type";
import { param } from "../utils/param";
import { getRelativeFilePath } from "../utils/uploadPaths";

const submissionRepository = new AssignmentSubmissionRepository();
const studyMaterialRepository = new StudyMaterialRepository();
const userRepository = new UserRepository();

export class AssignmentSubmissionController {

  /**
   * Student submits an assignment
   */
  public async submitAssignment(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const student = await userRepository.findByKeycloakId(keycloakId);
      if (!student) return res.status(404).json({ message: 'User not found' });

      // Only students can submit assignments
      if (student.role !== UserRole.STUDENT) {
        return res.status(403).json({ 
          message: 'Only students can submit assignments' 
        });
      }

      // Check if file was uploaded
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded. Please upload your assignment.' });
      }

      const { assignmentId, comments } = req.body;

      // Validate required fields
      if (!assignmentId) {
        return res.status(400).json({ message: "assignmentId is required" });
      }

      // Fetch the assignment
      const assignment = await studyMaterialRepository.findById(assignmentId);
      if (!assignment) {
        return res.status(404).json({ message: "Assignment not found" });
      }

      // Verify it's actually an assignment
      if (assignment.type !== StudyMaterialType.ASSIGNMENT) {
        return res.status(400).json({ 
          message: "The specified material is not an assignment" 
        });
      }

      // Check if assignment is active
      if (assignment.isActive !== 1) {
        return res.status(400).json({ 
          message: "This assignment is no longer available" 
        });
      }

      // Check if assignment is accepting submissions
      if (assignment.acceptingSubmissions !== 1) {
        return res.status(400).json({ 
          message: "This assignment is no longer accepting submissions. The submission period has been closed by the instructor." 
        });
      }

      // Check if past due date
      const now = new Date();
      let isLate = false;
      if (assignment.dueDate) {
        if (now > assignment.dueDate) {
          isLate = true;
          // You can choose to either block late submissions or mark them as late
          // For now, we'll allow but mark as late
        }
      }

      // Check if student has access to this assignment
      // Check: same department, year, and semester
      if (student.departmentId !== assignment.departmentId) {
        return res.status(403).json({ 
          message: "Access denied: This assignment is not for your department" 
        });
      }

      if (assignment.year && student.year !== assignment.year) {
        return res.status(403).json({ 
          message: `Access denied: This assignment is for year ${assignment.year} students` 
        });
      }

      if (assignment.semester && student.semester !== assignment.semester) {
        return res.status(403).json({ 
          message: `Access denied: This assignment is for semester ${assignment.semester} students` 
        });
      }

      // Check if student has already submitted
      const existingSubmission = await submissionRepository.findByAssignmentAndStudent(
        assignmentId, 
        student.id
      );

      if (existingSubmission) {
        return res.status(409).json({ 
          message: "You have already submitted this assignment. Use the resubmit endpoint to update.",
          submissionId: existingSubmission.id,
          canResubmit: existingSubmission.status !== SubmissionStatus.GRADED
        });
      }

      // Generate file URL
      const fileUrl = getRelativeFilePath('assignment-submissions', req.file.filename);

      // Create submission
      const submission = await submissionRepository.create({
        assignmentId,
        studentId: student.id,
        subjectId: assignment.subjectId,
        departmentId: assignment.departmentId,
        year: assignment.year,
        semester: assignment.semester,
        fileUrl,
        comments,
        status: isLate ? SubmissionStatus.LATE : SubmissionStatus.SUBMITTED,
        isActive: 1
      });

      logger.info('Assignment submitted successfully', {
        submissionId: submission.id,
        assignmentId,
        studentId: student.id,
        fileName: req.file.filename,
        isLate
      });

      return res.status(201).json({ 
        message: isLate 
          ? "Assignment submitted successfully (marked as late submission)" 
          : "Assignment submitted successfully", 
        data: {
          ...submission,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype,
          isLate
        }
      });

    } catch (error) {
      logger.error("Error submitting assignment", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Student resubmits an assignment (updates existing submission)
   */
  public async resubmitAssignment(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id); // submission ID
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const student = await userRepository.findByKeycloakId(keycloakId);
      if (!student) return res.status(404).json({ message: 'User not found' });

      // Check if file was uploaded
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded. Please upload your assignment.' });
      }

      const { comments } = req.body;

      // Find existing submission
      const submission = await submissionRepository.findById(id);
      if (!submission) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      // Verify ownership
      if (submission.studentId !== student.id) {
        return res.status(403).json({ 
          message: 'Access denied: You can only resubmit your own assignments' 
        });
      }

      // Check if already graded
      if (submission.status === SubmissionStatus.GRADED) {
        return res.status(400).json({ 
          message: 'Cannot resubmit: Assignment has already been graded' 
        });
      }

      // Update submission
      const fileUrl = getRelativeFilePath('assignment-submissions', req.file.filename);
      submission.fileUrl = fileUrl;
      submission.comments = comments || submission.comments;
      submission.status = SubmissionStatus.RESUBMITTED;

      await submissionRepository.save(submission);

      logger.info('Assignment resubmitted', {
        submissionId: submission.id,
        studentId: student.id,
        fileName: req.file.filename
      });

      return res.status(200).json({ 
        message: "Assignment resubmitted successfully", 
        data: {
          ...submission,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype
        }
      });

    } catch (error) {
      logger.error("Error resubmitting assignment", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Get student's own submissions
   */
  public async getMySubmissions(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const student = await userRepository.findByKeycloakId(keycloakId);
      if (!student) return res.status(404).json({ message: 'User not found' });

      const submissions = await submissionRepository.findByStudent(student.id);

      return res.status(200).json({
        message: "Submissions retrieved successfully",
        count: submissions.length,
        data: submissions
      });

    } catch (error) {
      logger.error("Error fetching submissions", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Get all submissions for an assignment (Faculty/HOD)
   */
  public async getAssignmentSubmissions(req: Request, res: Response): Promise<Response> {
    try {
      const assignmentId = param(req.params.assignmentId);
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      // Verify assignment exists
      const assignment = await studyMaterialRepository.findById(assignmentId);
      if (!assignment) {
        return res.status(404).json({ message: "Assignment not found" });
      }

      // Check access
      if (!RBACHelper.canAccessSubject(user, assignment.subject)) {
        return res.status(403).json({ 
          message: "Access denied: You don't have access to this subject" 
        });
      }

      const submissions = await submissionRepository.findByAssignment(assignmentId);
      const stats = await submissionRepository.getSubmissionStats(assignmentId);

      return res.status(200).json({
        message: "Submissions retrieved successfully",
        stats,
        count: submissions.length,
        data: submissions
      });

    } catch (error) {
      logger.error("Error fetching assignment submissions", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Grade a submission (Faculty/HOD)
   */
  public async gradeSubmission(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const grader = await userRepository.findByKeycloakId(keycloakId);
      if (!grader) return res.status(404).json({ message: 'User not found' });

      const { marks, totalMarks, feedback } = req.body;

      // Validate
      if (marks === undefined || totalMarks === undefined) {
        return res.status(400).json({ 
          message: "marks and totalMarks are required" 
        });
      }

      if (marks < 0 || marks > totalMarks) {
        return res.status(400).json({ 
          message: "Invalid marks: must be between 0 and totalMarks" 
        });
      }

      // Find submission
      const submission = await submissionRepository.findById(id);
      if (!submission) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      // Check access
      if (!RBACHelper.canAccessSubject(grader, submission.subject)) {
        return res.status(403).json({ 
          message: "Access denied: You don't have access to this subject" 
        });
      }

      // Update submission with grades
      submission.marks = marks;
      submission.totalMarks = totalMarks;
      submission.feedback = feedback;
      submission.gradedById = grader.id;
      submission.gradedAt = new Date();
      submission.status = SubmissionStatus.GRADED;

      await submissionRepository.save(submission);

      logger.info('Assignment graded', {
        submissionId: submission.id,
        gradedBy: grader.id,
        marks: `${marks}/${totalMarks}`
      });

      return res.status(200).json({ 
        message: "Assignment graded successfully", 
        data: submission 
      });

    } catch (error) {
      logger.error("Error grading submission", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Delete submission (Student can delete own ungraded submission)
   */
  public async deleteSubmission(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      const submission = await submissionRepository.findById(id);
      if (!submission) {
        return res.status(404).json({ message: 'Submission not found' });
      }

      // Students can only delete their own ungraded submissions
      if (user.role === UserRole.STUDENT) {
        if (submission.studentId !== user.id) {
          return res.status(403).json({ 
            message: 'Access denied: You can only delete your own submissions' 
          });
        }
        if (submission.status === SubmissionStatus.GRADED) {
          return res.status(400).json({ 
            message: 'Cannot delete: Assignment has been graded' 
          });
        }
      } else {
        // Faculty/HOD can delete any submission in their scope
        if (!RBACHelper.canAccessSubject(user, submission.subject)) {
          return res.status(403).json({ 
            message: "Access denied" 
          });
        }
      }

      await submissionRepository.deactivate(id);

      logger.info('Submission deleted', { submissionId: id, deletedBy: user.id });
      return res.status(200).json({ message: "Submission deleted successfully" });

    } catch (error) {
      logger.error("Error deleting submission", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
}
