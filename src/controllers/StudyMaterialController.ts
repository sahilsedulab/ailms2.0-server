import { Request, Response } from "express";
import logger from "../utils/logger";
import { StudyMaterialRepository } from "../repositories/StudyMaterialRepository";
import { UserRepository } from "../repositories/UserRepository";
import { StudyMaterialType } from "../entities/StudyMaterial"; 
import { getUserFromToken } from "../middlewares/rbac";
import { RBACHelper } from "../utils/rbacHelper";
import { SubjectRepository } from "../repositories/OrganizationRepository"; // Assuming this is where SubjectRepo lives
import { ActivityService } from "../services/ActivityService";
import { param } from "../utils/param";
import { getRelativeFilePath } from "../utils/uploadPaths";

const studyMaterialRepository = new StudyMaterialRepository();
const userRepository = new UserRepository();
const subjectRepository = new SubjectRepository();
const activityService = new ActivityService();

export class StudyMaterialController {

  public async uploadMaterial(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const uploader = await userRepository.findByKeycloakId(keycloakId);
      if (!uploader) return res.status(404).json({ message: 'User not found' });

      // Check if file was uploaded
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded. Please upload a file.' });
      }

      const {
        title,
        description,
        type,
        subjectId,
        dueDate,
        totalMarks,
        acceptingSubmissions,
        year,
        semester,
        division
      } = req.body;

      // 1️⃣ Basic Validation
      if (!title || !type || !subjectId) {
        return res.status(400).json({
          message: "title, type, and subjectId are required",
        });
      }

      // Validate mandatory fields for HOD and Faculty
      if (!year) {
        return res.status(400).json({
          message: "year is required",
        });
      }

      if (!semester) {
        return res.status(400).json({
          message: "semester is required",
        });
      }

      // Parse and validate division
      let parsedDivisions: string[] = [];
      if (division) {
        try {
          parsedDivisions = typeof division === 'string' ? JSON.parse(division) : division;
          if (!Array.isArray(parsedDivisions) || parsedDivisions.length === 0) {
            return res.status(400).json({
              message: "division must be a non-empty array",
            });
          }
          // Validate division values - allow any non-empty string
          const invalidDivisions = parsedDivisions.filter(div => !div || typeof div !== 'string' || div.trim().length === 0);
          if (invalidDivisions.length > 0) {
            return res.status(400).json({
              message: "All divisions must be non-empty strings",
            });
          }
          // Clean up divisions - trim and ensure they're strings
          parsedDivisions = parsedDivisions.map(div => div.toString().trim()).filter(div => div.length > 0);
        } catch (error) {
          return res.status(400).json({
            message: "division must be a valid JSON array",
          });
        }
      } else {
        return res.status(400).json({
          message: "division is required",
        });
      }

      // Validate assignment-specific fields
      if (type === StudyMaterialType.ASSIGNMENT) {
        if (dueDate && isNaN(Date.parse(dueDate))) {
          return res.status(400).json({ message: "Invalid dueDate format" });
        }
        if (totalMarks && (isNaN(totalMarks) || totalMarks <= 0)) {
          return res.status(400).json({ message: "totalMarks must be a positive number" });
        }
      }

      // Validate year and semester
      if (year && (isNaN(year) || year < 1 || year > 4)) {
        return res.status(400).json({ message: "year must be between 1 and 4" });
      }

      // 2️⃣ Validate Enum Type
      if (!Object.values(StudyMaterialType).includes(type)) {
        return res.status(400).json({ message: "Invalid material type" });
      }

      // 3️⃣ Fetch Subject to check existence
      const subject = await subjectRepository.findById(subjectId);
      if (!subject) {
        return res.status(404).json({ message: "Subject not found" });
      }

      // 4️⃣ RBAC Check: Organizational Access
      // Check if the user belongs to the same Org/Dept as the subject
      if (!RBACHelper.canAccessSubject(uploader, subject)) {
        return res.status(403).json({ 
          message: "Access denied: You do not have access to this subject's department" 
        });
      }

      // 5️⃣ RBAC Check: Permission by Material Type (HOD vs Faculty logic)
      // Check if this specific role can upload this specific type (e.g. Syllabus)
      if (!RBACHelper.canUploadStudyMaterial(uploader, type)) {
        return res.status(403).json({ 
          message: `Permission denied: ${uploader.role} cannot upload ${type}.` 
        });
      }

      // 6️⃣ Generate file URL from uploaded file
      const fileUrl = getRelativeFilePath('study-materials', req.file.filename);

      // 7️⃣ Save to Database
      const materialData: any = {
        title,
        description,
        type,
        fileUrl,
        subjectId,
        departmentId: subject.departmentId,
        year: parseInt(year),
        semester: semester,
        division: parsedDivisions,
        uploadedById: uploader.id,
        uploadedByRole: uploader.role,
        isActive: 1
      };

      // Add assignment-specific fields if type is assignment
      if (type === StudyMaterialType.ASSIGNMENT) {
        materialData.dueDate = dueDate ? new Date(dueDate) : null;
        materialData.totalMarks = totalMarks ? parseInt(totalMarks) : null;
        materialData.acceptingSubmissions = acceptingSubmissions !== undefined ? parseInt(acceptingSubmissions) : 1;
      }

      const material = await studyMaterialRepository.create(materialData);

      logger.info('Material uploaded successfully', {
        id: material.id,
        title: material.title,
        type: material.type,
        fileName: req.file.filename,
        fileSize: req.file.size,
        uploader: uploader.email
      });

      activityService.createDepartmentStudyMaterialActivity(
          uploader.id, 
          subjectId, 
          material.id, 
          'upload'
      );

      return res.status(201).json({ 
        message: "Material uploaded successfully", 
        data: {
          ...material,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype
        }
      });

    } catch (error) {
      logger.error("Error uploading material", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  // Get materials (with optional filters)
  public async getMaterials(req: Request, res: Response): Promise<Response> {
    try {
      const { subjectId, type, departmentId, year, semester, division } = req.query;

      let materials;

      // Option 1: Filter by department, year, semester, division (for students)
      if (departmentId) {
        materials = await studyMaterialRepository.findByDepartmentYearSemester(
          departmentId as string,
          year ? parseInt(year as string) : undefined,
          semester as string,
          division as string,
          type as StudyMaterialType
        );
      }
      // Option 2: Filter by subject with academic criteria (for students)
      else if (subjectId) {
        // Check if academic filters are provided (student filtering)
        if (year || semester || division) {
          materials = await studyMaterialRepository.findBySubjectWithAcademicFilter(
            subjectId as string,
            year ? parseInt(year as string) : undefined,
            semester as string,
            division as string,
            type as StudyMaterialType
          );
        } else {
          // Traditional subject filtering (for faculty/HOD)
          if (type) {
            if (!Object.values(StudyMaterialType).includes(type as StudyMaterialType)) {
              return res.status(400).json({ message: "Invalid type parameter" });
            }
            materials = await studyMaterialRepository.findBySubjectAndType(
              subjectId as string, 
              type as StudyMaterialType
            );
          } else {
            materials = await studyMaterialRepository.findAllBySubject(subjectId as string);
          }
        }
      } else {
        return res.status(400).json({ 
          message: "Either subjectId or departmentId is required" 
        });
      }

      // 2. Transform the response
      // We loop through the materials and add 'subjectName' manually
      const formattedData = materials.map(material => ({
          ...material,
          subjectName: material.subject?.name, // <--- Extract name here
          // Optional: You can set material.subject = undefined here if you don't want the nested object
      }));

      return res.status(200).json({
        message: "Materials retrieved successfully",
        count: formattedData.length,
        data: formattedData,
      });

    } catch (error) {
      logger.error("Error fetching materials", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async deleteMaterial(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);
      const { keycloakId } = getUserFromToken(req);
      
      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      // 1. Find User
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      // 2. Find Material
      const material = await studyMaterialRepository.findById(id);
      if (!material) return res.status(404).json({ message: 'Material not found' });

      // 3. RBAC: Can this user delete this file?
      // Logic: Only the Uploader OR the HOD/Admin can delete it
      if (!RBACHelper.canModifyOrDelete(user, material)) {
        return res.status(403).json({ 
            message: "Access denied: You can only delete your own files" 
        });
      }

      // 4. Soft Delete (Deactivate)
      await studyMaterialRepository.deactivate(id);

      logger.info(`Material deleted: ${id} by ${user.email}`);
      return res.status(200).json({ message: "Material deleted successfully" });

    } catch (error) {
      logger.error("Error deleting material", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async updateMaterial(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);
      const { keycloakId } = getUserFromToken(req);
      const { title, description, isActive } = req.body; // Allow updating these fields

      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      // 1. Find User
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      // 2. Find Material
      const material = await studyMaterialRepository.findById(id);
      if (!material) return res.status(404).json({ message: 'Material not found' });

      // 3. RBAC: Can this user edit this file?
      if (!RBACHelper.canModifyOrDelete(user, material)) {
        return res.status(403).json({ 
            message: "Access denied: You can only update your own files" 
        });
      }

      // 4. Update allowed fields
      if (title) material.title = title;
      if (description) material.description = description;
      if (isActive !== undefined) material.isActive = isActive;

      // Update assignment-specific fields
      if (material.type === StudyMaterialType.ASSIGNMENT) {
        const { dueDate, totalMarks, acceptingSubmissions } = req.body;
        
        if (dueDate !== undefined) {
          material.dueDate = dueDate ? new Date(dueDate) : undefined;
        }
        if (totalMarks !== undefined) {
          material.totalMarks = totalMarks ? parseInt(totalMarks) : undefined;
        }
        if (acceptingSubmissions !== undefined) {
          material.acceptingSubmissions = parseInt(acceptingSubmissions);
        }
      }

      // Use a save or update method in your repository
      // Assuming your repo has a basic save() that handles updates for existing entities
      await studyMaterialRepository.save(material); 

      logger.info(`Material updated: ${id} by ${user.email}`);
      if (material.subjectId) {
          activityService.createDepartmentStudyMaterialActivity(
              user.id, 
              material.subjectId, 
              material.id, 
              'update'
          );
      }
      return res.status(200).json({ message: "Material updated successfully", data: material });

    } catch (error) {
      logger.error("Error updating material", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async reactivateMaterial(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      // 1. Find User
      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      const material = await studyMaterialRepository.findById(id);
      
      if (!material) return res.status(404).json({ message: 'Material not found' });

      // 3. RBAC: Can this user restore this file?
      if (!RBACHelper.canModifyOrDelete(user, material)) {
        return res.status(403).json({ 
            message: "Access denied: You can only reactivate your own files" 
        });
      }

      // 4. Reactivate
      await studyMaterialRepository.reactivate(id);

      logger.info(`Material reactivated: ${id} by ${user.email}`);
      return res.status(200).json({ message: "Material reactivated successfully" });

    } catch (error) {
      logger.error("Error reactivating material", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  /**
   * Toggle accepting submissions for an assignment
   */
  public async toggleSubmissions(req: Request, res: Response): Promise<Response> {
    try {
      const id = param(req.params.id);
      const { keycloakId } = getUserFromToken(req);
      const { acceptingSubmissions } = req.body;

      if (!keycloakId) return res.status(401).json({ message: 'Unauthorized' });

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      const material = await studyMaterialRepository.findById(id);
      if (!material) return res.status(404).json({ message: 'Material not found' });

      // Check if it's an assignment
      if (material.type !== StudyMaterialType.ASSIGNMENT) {
        return res.status(400).json({ 
          message: 'This operation is only valid for assignments' 
        });
      }

      // RBAC check
      if (!RBACHelper.canModifyOrDelete(user, material)) {
        return res.status(403).json({ 
          message: "Access denied: You can only modify your own assignments" 
        });
      }

      // Toggle or set specific value
      if (acceptingSubmissions !== undefined) {
        material.acceptingSubmissions = parseInt(acceptingSubmissions) ? 1 : 0;
      } else {
        material.acceptingSubmissions = material.acceptingSubmissions === 1 ? 0 : 1;
      }

      await studyMaterialRepository.save(material);

      const status = material.acceptingSubmissions === 1 ? 'opened' : 'closed';
      logger.info(`Assignment submissions ${status}: ${id} by ${user.email}`);

      return res.status(200).json({ 
        message: `Assignment submissions ${status} successfully`,
        data: {
          id: material.id,
          title: material.title,
          acceptingSubmissions: material.acceptingSubmissions,
          dueDate: material.dueDate
        }
      });

    } catch (error) {
      logger.error("Error toggling submissions", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
}