import { Request, Response } from 'express';
import { 
    UniversityRepository, 
    CollegeRepository, 
    DepartmentRepository, 
    SubjectRepository 
} from '../repositories/OrganizationRepository';
import { UserRepository } from '../repositories/UserRepository';
import { SubjectRequestRepository } from '../repositories/SubjectRequestRepository';
import { getUserFromToken } from '../middlewares/rbac';
import logger from '../utils/logger';
import { FacultySubjectRepository } from '../repositories/FacultySubjectRepository';
import { param } from '../utils/param';

const universityRepo = new UniversityRepository();
const collegeRepo = new CollegeRepository();
const departmentRepo = new DepartmentRepository();
const subjectRepo = new SubjectRepository();
const userRepo = new UserRepository();
const subjectRequestRepo = new SubjectRequestRepository();
const facultySubjectRepo = new FacultySubjectRepository();

export class OrganizationController {
    // ==================== UNIVERSITY MANAGEMENT ====================
    
    /**
     * Create a new university (super_admin only)
     * POST /api/organizations/universities
     */
    public async createUniversity(req: Request, res: Response): Promise<Response> {
        try {
            const { code, name, address, contactEmail, contactPhone } = req.body;
            const { keycloakId } = getUserFromToken(req);

            logger.info('University creation attempt', { code, name, createdBy: keycloakId });

            if (!code || !name) {
                logger.warn('University creation failed: Missing required fields', { code, name });
                return res.status(400).json({ message: 'Code and name are required' });
            }

            // Check if code already exists
            const existing = await universityRepo.findByCode(code);
            if (existing) {
                logger.warn('University creation failed: Code already exists', { code, existingId: existing.id });
                return res.status(409).json({ message: 'University code already exists' });
            }

            const university = await universityRepo.create({
                code,
                name,
                address,
                contactEmail,
                contactPhone,
            });

            logger.info('University created successfully', { 
                universityId: university.id, 
                code: university.code,
                name: university.name 
            });

            return res.status(201).json({
                message: 'University created successfully',
                university,
            });
        } catch (error) {
            logger.error('Error creating university:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get all universities
     * GET /api/organizations/universities
     */
    public async getUniversities(req: Request, res: Response): Promise<Response> {
        try {
            const universities = await universityRepo.findAll();
            logger.info('Universities fetched', { count: universities.length });
            return res.status(200).json({ universities });
        } catch (error) {
            logger.error('Error fetching universities:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get university by ID
     * GET /api/organizations/universities/:id
     */
    public async getUniversityById(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);
            const university = await universityRepo.findById(id);
            
            if (!university) {
                return res.status(404).json({ message: 'University not found' });
            }
            
            logger.info('University fetched', { universityId: id });
            return res.status(200).json({ university });
        } catch (error) {
            logger.error('Error fetching university:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get universities without admin
     * GET /api/organizations/universities/without-admin
     */
    public async getUniversitiesWithoutAdmin(req: Request, res: Response): Promise<Response> {
        try {
            const universities = await universityRepo.findAll();
            
            // Filter universities that don't have a university_admin
            const universitiesWithoutAdmin = [];
            
            for (const university of universities) {
                const admin = await userRepo.findByUniversityIdAndRole(university.id, 'university_admin');
                if (!admin) {
                    universitiesWithoutAdmin.push(university);
                }
            }
            
            logger.info('Universities without admin fetched', { count: universitiesWithoutAdmin.length });
            return res.status(200).json({ universities: universitiesWithoutAdmin });
        } catch (error) {
            logger.error('Error fetching universities without admin:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get colleges without admin
     * GET /api/organizations/colleges/without-admin
     */
    public async getCollegesWithoutAdmin(req: Request, res: Response): Promise<Response> {
        try {
            const { universityId } = req.query;
            
            if (!universityId) {
                return res.status(400).json({ message: 'universityId is required' });
            }

            const colleges = await collegeRepo.findByUniversity(universityId as string);
            
            // Filter colleges that don't have a college_admin
            const collegesWithoutAdmin = [];
            
            for (const college of colleges) {
                const admin = await userRepo.findByCollegeIdAndRole(college.id, 'college_admin');
                if (!admin) {
                    collegesWithoutAdmin.push(college);
                }
            }
            
            logger.info('Colleges without admin fetched', { universityId, count: collegesWithoutAdmin.length });
            return res.status(200).json({ colleges: collegesWithoutAdmin });
        } catch (error) {
            logger.error('Error fetching colleges without admin:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    // ==================== COLLEGE MANAGEMENT ====================
    
    /**
     * Create a new college (university_admin only)
     * POST /api/organizations/colleges
     */
    public async createCollege(req: Request, res: Response): Promise<Response> {
        try {
            const { code, name, universityId, address, contactEmail, contactPhone } = req.body;
            const { keycloakId } = getUserFromToken(req);

            if (!code || !name || !universityId) {
                return res.status(400).json({ message: 'Code, name, and universityId are required' });
            }

            // Verify university exists
            const university = await universityRepo.findById(universityId);
            if (!university) {
                return res.status(404).json({ message: 'University not found' });
            }

            // Verify user is university_admin for this university
            const user = await userRepo.findByKeycloakId(keycloakId!);
            
            if (!user || user.universityId !== universityId) {
                return res.status(403).json({ message: 'You can only create colleges for your university' });
            }

            // Check if code already exists
            const existing = await collegeRepo.findByCode(code);
            if (existing) {
                return res.status(409).json({ message: 'College code already exists' });
            }

            const college = await collegeRepo.create({
                code,
                name,
                universityId,
                address,
                contactEmail,
                contactPhone,
                createdBy: user.id,
            });

            logger.info('College created successfully', {
                collegeId: college.id,
                code: college.code,
                name: college.name,
                universityId,
                createdBy: user.id
            });
            return res.status(201).json({
                message: 'College created successfully',
                college,
            });

        } catch (error) {
            logger.error('Error creating college:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get colleges by university
     * GET /api/organizations/colleges?universityId=xxx
     */
    public async getColleges(req: Request, res: Response): Promise<Response> {
        try {
            const { universityId } = req.query;

            const colleges = universityId 
                ? await collegeRepo.findByUniversity(universityId as string)
                : await collegeRepo.findAll();

            return res.status(200).json({ colleges });
        } catch (error) {
            logger.error('Error fetching colleges:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get college by ID
     * GET /api/organizations/colleges/:id
     */
    public async getCollegeById(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);
            const college = await collegeRepo.findById(id);
            
            if (!college) {
                return res.status(404).json({ message: 'College not found' });
            }
            
            logger.info('College fetched', { collegeId: id });
            return res.status(200).json({ college });
        } catch (error) {
            logger.error('Error fetching college:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    // ==================== DEPARTMENT MANAGEMENT ====================
    
    /**
     * Create a new department (college_admin only)
     * POST /api/organizations/departments
     */
    public async createDepartment(req: Request, res: Response): Promise<Response> {
        try {
            const { code, name, universityId, collegeId, description } = req.body;
            const { keycloakId } = getUserFromToken(req);

            if (!code || !name || !universityId || !collegeId) {
                return res.status(400).json({ message: 'Code, name, universityId, and collegeId are required' });
            }

            // Verify college exists
            const college = await collegeRepo.findById(collegeId);
            if (!college) {
                return res.status(404).json({ message: 'College not found' });
            }

            // Verify user is college_admin for this college
            const user = await userRepo.findByKeycloakId(keycloakId!);
            
            if (!user || user.collegeId !== collegeId) {
                return res.status(403).json({ message: 'You can only create departments for your college' });
            }

            // Check if code already exists
            const existing = await departmentRepo.findByCode(code);
            if (existing) {
                return res.status(409).json({ message: 'Department code already exists' });
            }

            const department = await departmentRepo.create({
                code,
                name,
                universityId,
                collegeId,
                description,
                createdBy: user.id,
            });

            return res.status(201).json({
                message: 'Department created successfully',
                department,
            });
        } catch (error) {
            logger.error('Error creating department:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get departments by college
     * GET /api/organizations/departments?collegeId=xxx&page=1&limit=10
     */
    public async getDepartments(req: Request, res: Response): Promise<Response> {
        try {
            const { collegeId, universityId, page, limit } = req.query;

            // Parse pagination parameters
            const pageNum = page ? parseInt(page as string, 10) : undefined;
            const limitNum = limit ? parseInt(limit as string, 10) : undefined;

            let result;
            if (collegeId) {
                result = await departmentRepo.findByCollege(
                    collegeId as string, 
                    undefined, 
                    pageNum, 
                    limitNum
                );
                
                // Return paginated response
                if (pageNum !== undefined && limitNum !== undefined) {
                    return res.status(200).json({
                        departments: result.departments,
                        pagination: {
                            page: pageNum,
                            limit: limitNum,
                            total: result.total,
                            totalPages: Math.ceil(result.total / limitNum)
                        }
                    });
                }
                
                // Return all departments without pagination
                return res.status(200).json({ departments: result.departments });
            } else if (universityId) {
                const departments = await departmentRepo.findByUniversity(universityId as string);
                return res.status(200).json({ departments });
            } else {
                const departments = await departmentRepo.findAll();
                return res.status(200).json({ departments });
            }
        } catch (error) {
            logger.error('Error fetching departments:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    // ==================== SUBJECT MANAGEMENT ====================
    
    /**
     * Create a new subject (hod only)
     * POST /api/organizations/subjects
     */
    public async createSubject(req: Request, res: Response): Promise<Response> {
        try {
            const { code, name, universityId, collegeId, departmentId, description, credits, year, semester, division, courseId } = req.body;
            const { keycloakId } = getUserFromToken(req);

            if (!code || !name || !universityId || !collegeId || !departmentId) {
                return res.status(400).json({ 
                    message: 'Code, name, universityId, collegeId, and departmentId are required' 
                });
            }

            // Verify department exists
            const department = await departmentRepo.findById(departmentId);
            if (!department) {
                return res.status(404).json({ message: 'Department not found' });
            }

            // Verify user is hod for this department
            const user = await userRepo.findByKeycloakId(keycloakId!);
            
            if (!user || user.departmentId !== departmentId) {
                return res.status(403).json({ message: 'You can only create subjects for your department' });
            }

            // Check if code already exists
            const existing = await subjectRepo.findByCode(code);
            if (existing) {
                return res.status(409).json({ message: 'Subject code already exists' });
            }

            const subject = await subjectRepo.create({
                code,
                name,
                universityId,
                collegeId,
                departmentId,
                description,
                credits,
                year,
                semester,
                division,
                courseId,
                createdBy: user.id,
            });

            return res.status(201).json({
                message: 'Subject created successfully',
                subject,
            });
        } catch (error) {
            logger.error('Error creating subject:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Allocate subjects to faculty (hod only)
     * POST /api/organizations/subjects/allocate
     */
    public async allocateSubjectsToFaculty(req: Request, res: Response) {
        try {
            const { facultyId, subjectIds } = req.body;

            if(!facultyId || !subjectIds || !Array.isArray(subjectIds) || subjectIds.length === 0){
                return res.status(400).json({
                    message : "facultyId and subjectIds (non-empty array) are required!"
                })
            }
            
            const currentUser = (req as any).user; 

            // 1. Authorization Check: Only HOD can allocate
            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can allocate subjects." });
            }

            // 2. Fetch faculty or HOD
            const faculty = await userRepo.findById(facultyId);
            if (!faculty) {
                return res.status(404).json({ message: "Faculty/HOD not found." });
            }

            // 3. Only faculty and HOD can be allocated subjects
            if (faculty.role !== 'faculty' && faculty.role !== 'hod') {
                return res.status(400).json({ message: "Only faculty and HOD can be allocated subjects." });
            }

            // 4. Department Check: Ensure HOD and Faculty/HOD are in the same department
            // HOD can allocate to themselves or to faculty/HOD in their department
            if (faculty.departmentId !== currentUser.departmentId) {
                return res.status(403).json({ message: "You can only allocate subjects to faculty/HOD in your department." });
            }

            // 5. Validate all subjects exist and belong to HOD's department
            const subjects = await subjectRepo.findByIds(subjectIds);
            
            if (subjects.length !== subjectIds.length) {
                const foundIds = subjects.map(s => s.id);
                const missingIds = subjectIds.filter(id => !foundIds.includes(id));
                return res.status(404).json({ 
                    message: "Some subjects not found", 
                    missingIds 
                });
            }

            // 6. Check if all subjects belong to HOD's department
            const invalidSubjects = subjects.filter(s => s.departmentId !== currentUser.departmentId);
            if (invalidSubjects.length > 0) {
                return res.status(403).json({ 
                    message: "You can only allocate subjects from your department",
                    invalidSubjects: invalidSubjects.map(s => ({ id: s.id, name: s.name, code: s.code }))
                });
            }

            // 7. Allocate subjects (this will replace existing allocations)
            const updatedFaculty = await userRepo.allocateSubjects(facultyId, subjectIds);
            
            logger.info('Subjects allocated to faculty', {
                facultyId,
                facultyName: faculty.fullname,
                subjectCount: subjectIds.length,
                allocatedBy: currentUser.keycloakId
            });

            return res.status(200).json({ 
                message: "Subjects allocated successfully", 
                faculty: {
                    id: updatedFaculty?.id,
                    fullname: updatedFaculty?.fullname,
                    email: updatedFaculty?.email,
                    subjects: subjects.map(s => ({ id: s.id, name: s.name, code: s.code }))
                }
            });
        } catch (error) {
            logger.error('Error allocating subjects to faculty:', error);
            return res.status(500).json({ 
                message: "Error during allocation", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Add subjects to faculty (append mode - hod only)
     * POST /api/organizations/subjects/add
     */
    public async addSubjectsToFaculty(req: Request, res: Response) {
        try {
            const { facultyId, subjectIds } = req.body;

            if(!facultyId || !subjectIds || !Array.isArray(subjectIds) || subjectIds.length === 0){
                return res.status(400).json({
                    message : "facultyId and subjectIds (non-empty array) are required!"
                })
            }
            
            const currentUser = (req as any).user; 

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can add subjects." });
            }

            const faculty = await userRepo.findByIdWithSubjects(facultyId);
            if (!faculty) {
                return res.status(404).json({ message: "Faculty not found." });
            }

            if (faculty.role !== 'faculty' && faculty.role !== 'hod') {
                return res.status(400).json({ message: "Only faculty and HOD can be allocated subjects." });
            }

            if (faculty.departmentId !== currentUser.departmentId) {
                return res.status(403).json({ message: "You can only add subjects to faculty/HOD in your department." });
            }

            // Validate subjects
            const subjects = await subjectRepo.findByIds(subjectIds);
            
            if (subjects.length !== subjectIds.length) {
                const foundIds = subjects.map(s => s.id);
                const missingIds = subjectIds.filter(id => !foundIds.includes(id));
                return res.status(404).json({ message: "Some subjects not found", missingIds });
            }

            const invalidSubjects = subjects.filter(s => s.departmentId !== currentUser.departmentId);
            if (invalidSubjects.length > 0) {
                return res.status(403).json({ 
                    message: "You can only add subjects from your department",
                    invalidSubjects: invalidSubjects.map(s => ({ id: s.id, name: s.name, code: s.code }))
                });
            }

            // Add new subjects to existing ones (avoid duplicates)
            const existingSubjectIds = faculty.subjects?.map(s => s.id) || [];
            const newSubjectIds = subjectIds.filter(id => !existingSubjectIds.includes(id));
            const allSubjectIds = [...existingSubjectIds, ...newSubjectIds];

            const updatedFaculty = await userRepo.allocateSubjects(facultyId, allSubjectIds);
            
            logger.info('Subjects added to faculty', {
                facultyId,
                newSubjectsCount: newSubjectIds.length,
                totalSubjects: allSubjectIds.length,
                addedBy: currentUser.keycloakId
            });

            return res.status(200).json({ 
                message: `${newSubjectIds.length} new subject(s) added successfully`,
                faculty: {
                    id: updatedFaculty?.id,
                    fullname: updatedFaculty?.fullname,
                    totalSubjects: allSubjectIds.length
                }
            });
        } catch (error) {
            logger.error('Error adding subjects to faculty:', error);
            return res.status(500).json({ 
                message: "Error adding subjects", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Remove subjects from faculty (hod only)
     * POST /api/organizations/subjects/remove
     */
    public async removeSubjectsFromFaculty(req: Request, res: Response) {
        try {
            const { facultyId, subjectIds } = req.body;

            if(!facultyId || !subjectIds || !Array.isArray(subjectIds) || subjectIds.length === 0){
                return res.status(400).json({
                    message : "facultyId and subjectIds (non-empty array) are required!"
                })
            }
            
            const currentUser = (req as any).user; 

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can remove subjects." });
            }

            const faculty = await userRepo.findByIdWithSubjects(facultyId);
            if (!faculty) {
                return res.status(404).json({ message: "Faculty not found." });
            }

            if (faculty.role !== 'faculty' && faculty.role !== 'hod') {
                return res.status(400).json({ message: "Only faculty and HOD can have subjects removed." });
            }

            if (faculty.departmentId !== currentUser.departmentId) {
                return res.status(403).json({ message: "You can only remove subjects from faculty/HOD in your department." });
            }

            // Remove specified subjects
            const existingSubjectIds = faculty.subjects?.map(s => s.id) || [];
            const remainingSubjectIds = existingSubjectIds.filter(id => !subjectIds.includes(id));

            const updatedFaculty = await userRepo.allocateSubjects(facultyId, remainingSubjectIds);
            
            logger.info('Subjects removed from faculty', {
                facultyId,
                removedCount: existingSubjectIds.length - remainingSubjectIds.length,
                remainingCount: remainingSubjectIds.length,
                removedBy: currentUser.keycloakId
            });

            return res.status(200).json({ 
                message: "Subjects removed successfully",
                faculty: {
                    id: updatedFaculty?.id,
                    fullname: updatedFaculty?.fullname,
                    remainingSubjects: remainingSubjectIds.length
                }
            });
        } catch (error) {
            logger.error('Error removing subjects from faculty:', error);
            return res.status(500).json({ 
                message: "Error removing subjects", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get faculty's allocated subjects
     * GET /api/organizations/faculty/:facultyId/subjects
     */
    public async getFacultySubjects(req: Request, res: Response) {
        try {
            const facultyId = param(req.params.facultyId);
            const currentUser = (req as any).user;

            const faculty = await userRepo.findByIdWithSubjects(facultyId);
            if (!faculty) {
                return res.status(404).json({ message: "Faculty not found." });
            }

            // HOD can view faculty/HOD in their department or their own subjects
            // Faculty can view their own subjects
            if (currentUser.role === 'hod') {
                if (faculty.departmentId !== currentUser.departmentId && faculty.id !== currentUser.id) {
                    return res.status(403).json({ message: "You can only view faculty/HOD in your department or your own subjects." });
                }
            } else if (currentUser.role === 'faculty') {
                if (faculty.id !== currentUser.id) {
                    return res.status(403).json({ message: "You can only view your own subjects." });
                }
            }

            return res.status(200).json({
                faculty: {
                    id: faculty.id,
                    fullname: faculty.fullname,
                    email: faculty.email,
                    departmentId: faculty.departmentId
                },
                subjects: faculty.subjects?.map(s => ({
                    id: s.id,
                    code: s.code,
                    name: s.name,
                    credits: s.credits,
                    departmentId: s.departmentId
                })) || []
            });
        } catch (error) {
            logger.error('Error fetching faculty subjects:', error);
            return res.status(500).json({ 
                message: "Error fetching subjects", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get current faculty's own subjects from faculty_subjects table
     * GET /api/organizations/my-faculty-subjects
     */
    public async getMyFacultySubjects(req: Request, res: Response) {
        try {
            const currentUser = (req as any).user;

            // Both faculty and HOD can access this endpoint
            if (currentUser.role !== 'faculty' && currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only faculty and HOD can access this endpoint." });
            }

            // Get subjects assigned to this user from faculty_subjects table
            const facultySubjects = await facultySubjectRepo.findByFacultyId(currentUser.id, true);

            // Extract subjects with their details
            const subjects = facultySubjects.map(fs => ({
                id: fs.subject.id,
                code: fs.subject.code,
                name: fs.subject.name,
                departmentId: fs.subject.departmentId,
                universityId: fs.subject.universityId,
                collegeId: fs.subject.collegeId,
                credits: fs.subject.credits,
                year: fs.subject.year,
                semester: fs.subject.semester,
                isActive: fs.subject.isActive,
                allocatedAt: fs.allocatedAt,
                allocatedBy: fs.allocatedBy
            }));

            return res.status(200).json({
                success: true,
                message: "User subjects retrieved successfully",
                count: subjects.length,
                subjects: subjects
            });

        } catch (error) {
            logger.error('Error fetching user subjects:', error);
            return res.status(500).json({ 
                message: "Error fetching user subjects", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get all faculty with their subjects in HOD's department
     * GET /api/organizations/faculty-subjects
     */
    public async getAllFacultySubjects(req: Request, res: Response) {
        try {
            const currentUser = (req as any).user;

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can view this information." });
            }

            const facultyList = await userRepo.findFacultyWithSubjectsByDepartment(currentUser.departmentId);

            return res.status(200).json({
                department: currentUser.departmentId,
                facultyCount: facultyList.length,
                faculty: facultyList.map(f => {
                    const subjects = f.subjects || [];
                    const ownDeptSubjects = subjects.filter(s => s.departmentId === currentUser.departmentId);
                    const crossDeptSubjects = subjects.filter(s => s.departmentId !== currentUser.departmentId);
                    
                    return {
                        id: f.id,
                        fullname: f.fullname,
                        email: f.email,
                        role: f.role,
                        courseId: f.courseId || null,
                        totalSubjects: subjects.length,
                        ownDepartmentSubjects: ownDeptSubjects.length,
                        crossDepartmentSubjects: crossDeptSubjects.length,
                        subjects: subjects.map(s => ({
                            id: s.id,
                            code: s.code,
                            name: s.name,
                            credits: s.credits,
                            departmentId: s.departmentId,
                            isCrossDepartment: s.departmentId !== currentUser.departmentId
                        }))
                    };
                })
            });
        } catch (error) {
            logger.error('Error fetching all faculty subjects:', error);
            return res.status(500).json({ 
                message: "Error fetching faculty subjects", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get all faculty teaching a specific subject
     * GET /api/organizations/subjects/:subjectId/faculty
     */
    public async getSubjectFaculty(req: Request, res: Response) {
        try {
            const subjectId = param(req.params.subjectId);
            const currentUser = (req as any).user;

            // 1. Fetch subject details
            const subject = await subjectRepo.findById(subjectId);
            if (!subject) {
                return res.status(404).json({ message: "Subject not found." });
            }

            // 2. Validate HOD Permissions (Support for cross-department logic)
            // Checks if user is HOD and if they have authority over the specific subject's department
            if (currentUser.role === 'hod' && subject.departmentId !== currentUser.departmentId) {
                return res.status(403).json({ message: "You can only view subjects in your department." });
            }

            // 3. Get faculty assigned to this subject
            const facultyTeachingSubject = await facultySubjectRepo.findBySubjectId(subjectId);
            
            if (!facultyTeachingSubject || facultyTeachingSubject.length === 0) {
                return res.status(404).json({ message: "No faculty teaching this subject." });
            }

            // 4. Resolve Faculty Names (FIX: Parallel fetching instead of mapping promises)
            const detailedFaculty = await Promise.all(
                facultyTeachingSubject.map(async (f) => {
                    const user = await userRepo.findById(f.facultyId);
                    return {
                        id: f.facultyId,
                        fullname: user?.fullname || "Unknown Faculty", // Handle potential missing user records
                        email: user?.email,
                        departmentId: user?.departmentId
                    };
                })
            );

            return res.status(200).json({
                subject: {
                    id: subject.id,
                    code: subject.code,
                    name: subject.name,
                    credits: subject.credits,
                    departmentId: subject.departmentId
                },
                facultyCount: detailedFaculty.length,
                faculties: detailedFaculty
            });
        } catch (error) {
            // Logging using the Winston/Morgan setup mentioned in your experience
            logger.error('Error fetching subject faculty:', error);
            return res.status(500).json({ 
                message: "Error fetching faculty", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get all faculty (from any department) teaching subjects from HOD's department
     * GET /api/organizations/cross-department-faculty
     * Shows which faculty from other departments are teaching HOD's subjects
     */
    public async getCrossDepartmentFaculty(req: Request, res: Response) {
        try {
            const currentUser = (req as any).user;

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can view this information." });
            }

            // Get all subjects from HOD's department
            const result = await subjectRepo.findByDepartment(currentUser.departmentId);
            const departmentSubjects = result.subjects;
            
            // For each subject, get faculty teaching it
            const crossDepartmentFaculty: any[] = [];
            
            for (const subject of departmentSubjects) {
                const subjectWithFaculty = await subjectRepo.findByIdWithFaculty(subject.id);
                
                if (subjectWithFaculty?.faculties) {
                    // Filter faculty from other departments
                    const externalFaculty = subjectWithFaculty.faculties.filter(
                        f => f.departmentId !== currentUser.departmentId
                    );
                    
                    if (externalFaculty.length > 0) {
                        crossDepartmentFaculty.push({
                            subject: {
                                id: subject.id,
                                code: subject.code,
                                name: subject.name,
                                credits: subject.credits
                            },
                            externalFaculty: externalFaculty.map(f => ({
                                id: f.id,
                                fullname: f.fullname,
                                email: f.email,
                                departmentId: f.departmentId
                            }))
                        });
                    }
                }
            }

            return res.status(200).json({
                hodDepartment: currentUser.departmentId,
                message: "Faculty from other departments teaching your department's subjects",
                count: crossDepartmentFaculty.length,
                data: crossDepartmentFaculty
            });
        } catch (error) {
            logger.error('Error fetching cross-department faculty:', error);
            return res.status(500).json({ 
                message: "Error fetching cross-department faculty", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get Faculty Dashboard - Complete overview for faculty
     * GET /api/organizations/faculty/dashboard
     * Shows all information faculty needs: profile, subjects, departments, statistics
     */
    public async getFacultyDashboard(req: Request, res: Response) {
        try {
            const currentUser = (req as any).user;

            // Both faculty and HOD can access faculty dashboard
            if (currentUser.role !== 'faculty' && currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only faculty and HOD can access this dashboard." });
            }

            // Get faculty with all subjects
            const faculty = await userRepo.findByIdWithSubjects(currentUser.id);
            if (!faculty) {
                return res.status(404).json({ message: "Faculty not found." });
            }

            const subjects = faculty.subjects || [];

            // Group subjects by department
            const subjectsByDepartment = subjects.reduce((acc, subject) => {
                const deptId = subject.departmentId;
                if (!acc[deptId]) {
                    acc[deptId] = [];
                }
                acc[deptId].push({
                    id: subject.id,
                    code: subject.code,
                    name: subject.name,
                    credits: subject.credits,
                    description: subject.description,
                    isActive: subject.isActive
                });
                return acc;
            }, {} as Record<string, any[]>);

            // Get department details for each department
            const departmentIds = Object.keys(subjectsByDepartment);
            const departmentDetails = await Promise.all(
                departmentIds.map(async (deptId) => {
                    const dept = await departmentRepo.findById(deptId);
                    return {
                        departmentId: deptId,
                        departmentName: dept?.name,
                        departmentCode: dept?.code,
                        isPrimaryDepartment: deptId === currentUser.departmentId,
                        subjectCount: subjectsByDepartment[deptId].length,
                        subjects: subjectsByDepartment[deptId]
                    };
                })
            );

            // Get primary department details
            const primaryDepartment = await departmentRepo.findById(currentUser.departmentId);
            const college = await collegeRepo.findById(currentUser.collegeId);
            const university = await universityRepo.findById(currentUser.universityId);

            // Calculate statistics
            const totalSubjects = subjects.length;
            const totalCredits = subjects.reduce((sum, s) => sum + (s.credits || 0), 0);
            const crossDepartmentSubjects = subjects.filter(s => s.departmentId !== currentUser.departmentId).length;
            const primaryDepartmentSubjects = subjects.filter(s => s.departmentId === currentUser.departmentId).length;

            return res.status(200).json({
                profile: {
                    id: faculty.id,
                    fullname: faculty.fullname,
                    email: faculty.email,
                    mobileNumber: faculty.mobileNumber,
                    isApproved: faculty.isApproved,
                    isActive: faculty.isActive,
                    createdAt: faculty.createdAt
                },
                organization: {
                    university: {
                        id: university?.id,
                        name: university?.name,
                        code: university?.code
                    },
                    college: {
                        id: college?.id,
                        name: college?.name,
                        code: college?.code
                    },
                    primaryDepartment: {
                        id: primaryDepartment?.id,
                        name: primaryDepartment?.name,
                        code: primaryDepartment?.code
                    }
                },
                statistics: {
                    totalSubjects,
                    totalCredits,
                    primaryDepartmentSubjects,
                    crossDepartmentSubjects,
                    departmentsTeachingIn: departmentIds.length,
                    isCrossDepartmentFaculty: crossDepartmentSubjects > 0
                },
                teachingAssignments: {
                    byDepartment: departmentDetails,
                    allSubjects: subjects.map(s => ({
                        id: s.id,
                        code: s.code,
                        name: s.name,
                        credits: s.credits,
                        departmentId: s.departmentId,
                        isCrossDepartment: s.departmentId !== currentUser.departmentId,
                        isActive: s.isActive
                    }))
                },
                capabilities: {
                    canRequestSubjects: true,
                    canViewOwnSubjects: true,
                    canViewStudents: true, // If you have student management
                    canPostActivities: true // If you have activity system
                }
            });
        } catch (error) {
            logger.error('Error fetching faculty dashboard:', error);
            return res.status(500).json({
                message: "Error fetching dashboard",
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Faculty requests to teach subjects from another department
     * POST /api/organizations/subjects/request
     * Faculty can request to teach subjects, HOD of that subject's department must approve
     */
    public async requestSubjects(req: Request, res: Response) {
        try {
            const { subjectIds, message } = req.body;
            const currentUser = (req as any).user;

            if (!subjectIds || !Array.isArray(subjectIds) || subjectIds.length === 0) {
                return res.status(400).json({
                    message: "subjectIds (non-empty array) is required!"
                });
            }

            // Both faculty and HOD can request subjects
            if (currentUser.role !== 'faculty' && currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only faculty and HOD can request subjects." });
            }

            // Validate all subjects exist
            const subjects = await subjectRepo.findByIds(subjectIds);

            if (subjects.length !== subjectIds.length) {
                const foundIds = subjects.map(s => s.id);
                const missingIds = subjectIds.filter(id => !foundIds.includes(id));
                return res.status(404).json({
                    message: "Some subjects not found",
                    missingIds
                });
            }

            // Create requests for each subject
            const createdRequests = [];
            const skippedRequests = [];

            for (const subject of subjects) {
                // Check if request already exists
                const existingRequest = await subjectRequestRepo.findExistingRequest(
                    currentUser.id,
                    subject.id
                );

                if (existingRequest) {
                    skippedRequests.push({
                        subjectId: subject.id,
                        subjectName: subject.name,
                        reason: 'Request already exists'
                    });
                    continue;
                }

                // Create new request
                const request = await subjectRequestRepo.create({
                    facultyId: currentUser.id,
                    subjectId: subject.id,
                    departmentId: subject.departmentId,
                    message: message || null,
                    status: 'pending'
                });

                createdRequests.push({
                    requestId: request.id,
                    subjectId: subject.id,
                    subjectName: subject.name,
                    subjectCode: subject.code,
                    departmentId: subject.departmentId,
                    isCrossDepartment: subject.departmentId !== currentUser.departmentId
                });
            }

            logger.info('Faculty requested subjects', {
                facultyId: currentUser.id,
                facultyName: currentUser.fullname,
                facultyDepartment: currentUser.departmentId,
                requestedSubjects: createdRequests.length,
                skippedSubjects: skippedRequests.length
            });

            return res.status(201).json({
                message: `${createdRequests.length} subject request(s) submitted successfully.`,
                createdRequests,
                skippedRequests,
                info: {
                    yourDepartment: currentUser.departmentId,
                    totalRequested: subjectIds.length,
                    created: createdRequests.length,
                    skipped: skippedRequests.length
                },
                nextSteps: "The HOD of each department will review your requests."
            });
        } catch (error) {
            logger.error('Error requesting subjects:', error);
            return res.status(500).json({
                message: "Error submitting request",
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get pending subject requests for HOD's department
     * GET /api/organizations/subjects/requests/pending
     * HOD can see all pending requests for subjects in their department
     */
    public async getPendingSubjectRequests(req: Request, res: Response) {
        try {
            const currentUser = (req as any).user;

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can view subject requests." });
            }

            const pendingRequests = await subjectRequestRepo.findPendingByDepartment(
                currentUser.departmentId
            );

            const formattedRequests = pendingRequests.map(request => ({
                requestId: request.id,
                faculty: {
                    id: request.faculty.id,
                    fullname: request.faculty.fullname,
                    email: request.faculty.email,
                    departmentId: request.faculty.departmentId,
                    isCrossDepartment: request.faculty.departmentId !== currentUser.departmentId
                },
                subject: {
                    id: request.subject.id,
                    code: request.subject.code,
                    name: request.subject.name,
                    credits: request.subject.credits
                },
                message: request.message,
                requestedAt: request.createdAt,
                status: request.status
            }));

            return res.status(200).json({
                count: formattedRequests.length,
                requests: formattedRequests
            });
        } catch (error) {
            logger.error('Error fetching pending subject requests:', error);
            return res.status(500).json({
                message: "Error fetching requests",
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Get faculty's own subject requests
     * GET /api/organizations/subjects/requests/my-requests
     * Faculty can see their own subject requests and their status
     */
    public async getMySubjectRequests(req: Request, res: Response) {
        try {
            const currentUser = (req as any).user;

            if (currentUser.role !== 'faculty' && currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only faculty and HOD can view their requests." });
            }

            const requests = await subjectRequestRepo.findByFacultyId(currentUser.id);

            const formattedRequests = requests.map(request => ({
                requestId: request.id,
                subject: {
                    id: request.subject.id,
                    code: request.subject.code,
                    name: request.subject.name,
                    credits: request.subject.credits,
                    departmentId: request.subject.departmentId
                },
                message: request.message,
                status: request.status,
                requestedAt: request.createdAt,
                reviewedAt: request.reviewedAt,
                rejectionReason: request.rejectionReason
            }));

            // Group by status
            const pending = formattedRequests.filter(r => r.status === 'pending');
            const approved = formattedRequests.filter(r => r.status === 'approved');
            const rejected = formattedRequests.filter(r => r.status === 'rejected');

            return res.status(200).json({
                total: formattedRequests.length,
                summary: {
                    pending: pending.length,
                    approved: approved.length,
                    rejected: rejected.length
                },
                requests: {
                    pending,
                    approved,
                    rejected
                }
            });
        } catch (error) {
            logger.error('Error fetching faculty subject requests:', error);
            return res.status(500).json({
                message: "Error fetching requests",
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Approve a subject request
     * POST /api/organizations/subjects/requests/:requestId/approve
     * HOD approves a faculty's request to teach a subject from their department
     */
    public async approveSubjectRequest(req: Request, res: Response) {
        try {
            const requestId = param(req.params.requestId);
            const currentUser = (req as any).user;

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can approve subject requests." });
            }

            const request = await subjectRequestRepo.findById(requestId);
            if (!request) {
                return res.status(404).json({ message: "Request not found." });
            }

            // Verify HOD is from the subject's department
            if (request.departmentId !== currentUser.departmentId) {
                return res.status(403).json({ 
                    message: "You can only approve requests for subjects in your department." 
                });
            }

            if (request.status !== 'pending') {
                return res.status(400).json({ 
                    message: `Request is already ${request.status}.` 
                });
            }

            // Approve the request
            await subjectRequestRepo.approve(requestId, currentUser.id);

            // Allocate the subject to the faculty
            const faculty = await userRepo.findByIdWithSubjects(request.facultyId);
            if (faculty) {
                const existingSubjectIds = faculty.subjects?.map(s => s.id) || [];
                if (!existingSubjectIds.includes(request.subjectId)) {
                    await userRepo.allocateSubjects(
                        request.facultyId,
                        [...existingSubjectIds, request.subjectId]
                    );
                }
            }

            logger.info('Subject request approved', {
                requestId,
                facultyId: request.facultyId,
                subjectId: request.subjectId,
                approvedBy: currentUser.id
            });

            return res.status(200).json({
                message: "Subject request approved and allocated successfully.",
                request: {
                    requestId: request.id,
                    facultyId: request.facultyId,
                    subjectId: request.subjectId,
                    status: 'approved'
                }
            });
        } catch (error) {
            logger.error('Error approving subject request:', error);
            return res.status(500).json({
                message: "Error approving request",
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Reject a subject request
     * POST /api/organizations/subjects/requests/:requestId/reject
     * HOD rejects a faculty's request to teach a subject from their department
     */
    public async rejectSubjectRequest(req: Request, res: Response) {
        try {
            const requestId = param(req.params.requestId);
            const { reason } = req.body;
            const currentUser = (req as any).user;

            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can reject subject requests." });
            }

            const request = await subjectRequestRepo.findById(requestId);
            if (!request) {
                return res.status(404).json({ message: "Request not found." });
            }

            // Verify HOD is from the subject's department
            if (request.departmentId !== currentUser.departmentId) {
                return res.status(403).json({ 
                    message: "You can only reject requests for subjects in your department." 
                });
            }

            if (request.status !== 'pending') {
                return res.status(400).json({ 
                    message: `Request is already ${request.status}.` 
                });
            }

            // Reject the request
            await subjectRequestRepo.reject(requestId, currentUser.id, reason);

            logger.info('Subject request rejected', {
                requestId,
                facultyId: request.facultyId,
                subjectId: request.subjectId,
                rejectedBy: currentUser.id,
                reason
            });

            return res.status(200).json({
                message: "Subject request rejected.",
                request: {
                    requestId: request.id,
                    facultyId: request.facultyId,
                    subjectId: request.subjectId,
                    status: 'rejected',
                    reason: reason || 'No reason provided'
                }
            });
        } catch (error) {
            logger.error('Error rejecting subject request:', error);
            return res.status(500).json({
                message: "Error rejecting request",
                error: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    }

    /**
     * Allocate subjects to faculty from any department (cross-department allocation)
     * POST /api/organizations/subjects/allocate-cross-department
     * This allows HOD to allocate subjects from their department to faculty from other departments
     */
    public async allocateCrossDepartmentSubjects(req: Request, res: Response) {
        try {
            const { facultyId, subjectIds } = req.body;

            if(!facultyId || !subjectIds || !Array.isArray(subjectIds) || subjectIds.length === 0){
                return res.status(400).json({
                    message : "facultyId and subjectIds (non-empty array) are required!"
                })
            }
            
            const currentUser = (req as any).user; 

            // 1. Authorization Check: Only HOD can allocate
            if (currentUser.role !== 'hod') {
                return res.status(403).json({ message: "Only HODs can allocate subjects." });
            }

            // 2. Fetch faculty or HOD (can be from any department)
            const faculty = await userRepo.findByIdWithSubjects(facultyId);
            if (!faculty) {
                return res.status(404).json({ message: "Faculty/HOD not found." });
            }

            // 3. Only faculty and HOD can be allocated subjects
            if (faculty.role !== 'faculty' && faculty.role !== 'hod') {
                return res.status(400).json({ message: "Only faculty and HOD can be allocated subjects." });
            }

            // 4. Validate all subjects exist
            const subjects = await subjectRepo.findByIds(subjectIds);
            
            if (subjects.length !== subjectIds.length) {
                const foundIds = subjects.map(s => s.id);
                const missingIds = subjectIds.filter(id => !foundIds.includes(id));
                return res.status(404).json({ 
                    message: "Some subjects not found", 
                    missingIds 
                });
            }

            // 5. Check if all subjects belong to HOD's department (HOD can only allocate their own subjects)
            const invalidSubjects = subjects.filter(s => s.departmentId !== currentUser.departmentId);
            if (invalidSubjects.length > 0) {
                return res.status(403).json({ 
                    message: "You can only allocate subjects from your department",
                    invalidSubjects: invalidSubjects.map(s => ({ 
                        id: s.id, 
                        name: s.name, 
                        code: s.code,
                        departmentId: s.departmentId 
                    }))
                });
            }

            // 6. Get existing subjects and add new ones (append mode for cross-department)
            const existingSubjectIds = faculty.subjects?.map(s => s.id) || [];
            const newSubjectIds = subjectIds.filter(id => !existingSubjectIds.includes(id));
            const allSubjectIds = [...existingSubjectIds, ...newSubjectIds];

            // 7. Allocate subjects
            const updatedFaculty = await userRepo.allocateSubjects(facultyId, allSubjectIds);
            
            logger.info('Cross-department subjects allocated to faculty', {
                facultyId,
                facultyName: faculty.fullname,
                facultyDepartment: faculty.departmentId,
                hodDepartment: currentUser.departmentId,
                newSubjectsCount: newSubjectIds.length,
                totalSubjects: allSubjectIds.length,
                allocatedBy: currentUser.keycloakId
            });

            return res.status(200).json({ 
                message: `${newSubjectIds.length} subject(s) allocated successfully (cross-department)`,
                info: {
                    facultyDepartment: faculty.departmentId,
                    subjectDepartment: currentUser.departmentId,
                    crossDepartment: faculty.departmentId !== currentUser.departmentId
                },
                faculty: {
                    id: updatedFaculty?.id,
                    fullname: updatedFaculty?.fullname,
                    email: updatedFaculty?.email,
                    departmentId: faculty.departmentId,
                    totalSubjects: allSubjectIds.length
                },
                newlyAllocatedSubjects: subjects
                    .filter(s => newSubjectIds.includes(s.id))
                    .map(s => ({ 
                        id: s.id, 
                        name: s.name, 
                        code: s.code,
                        departmentId: s.departmentId 
                    }))
            });
        } catch (error) {
            logger.error('Error allocating cross-department subjects:', error);
            return res.status(500).json({ 
                message: "Error during cross-department allocation", 
                error: error instanceof Error ? error.message : 'Unknown error' 
            });
        }
    }

    /**
     * Get subjects by department
     * GET /api/organizations/subjects?departmentId=xxx&page=1&limit=10
     */
    public async getSubjects(req: Request, res: Response): Promise<Response> {
        try {
            const { departmentId, collegeId, universityId, page, limit } = req.query;

            // Parse pagination parameters
            const pageNum = page ? parseInt(page as string, 10) : undefined;
            const limitNum = limit ? parseInt(limit as string, 10) : undefined;

            if (departmentId) {
                const result = await subjectRepo.findByDepartment(
                    departmentId as string,
                    undefined,
                    pageNum,
                    limitNum
                );

                // Return paginated response
                if (pageNum !== undefined && limitNum !== undefined) {
                    return res.status(200).json({
                        subjects: result.subjects,
                        pagination: {
                            page: pageNum,
                            limit: limitNum,
                            total: result.total,
                            totalPages: Math.ceil(result.total / limitNum)
                        }
                    });
                }

                // Return all subjects without pagination
                return res.status(200).json({ subjects: result.subjects });
            } else if (collegeId) {
                const subjects = await subjectRepo.findByCollege(collegeId as string);
                return res.status(200).json({ subjects });
            } else if (universityId) {
                const subjects = await subjectRepo.findByUniversity(universityId as string);
                return res.status(200).json({ subjects });
            } else {
                const subjects = await subjectRepo.findAll();
                return res.status(200).json({ subjects });
            }
        } catch (error) {
            logger.error('Error fetching subjects:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    // ==================== ACTIVATION/DEACTIVATION ====================
    
    /**
     * Activate/Deactivate University (Super Admin only)
     * POST /api/organizations/universities/:id/toggle-status
     */
    public async toggleUniversityStatus(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);

            const university = await universityRepo.findById(id);
            if (!university) {
                return res.status(404).json({ message: 'University not found' });
            }

            // Toggle the status: if currently active (1), set to inactive (0), and vice versa
            const newStatus = university.isActive === 1 ? 0 : 1;
            
            await universityRepo.update(id, { isActive: newStatus });

            return res.status(200).json({
                message: `University ${newStatus === 1 ? 'activated' : 'deactivated'} successfully`,
                university: { ...university, isActive: newStatus }
            });
        } catch (error) {
            logger.error('Error toggling university status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Activate/Deactivate College (University Admin only)
     * POST /api/organizations/colleges/:id/toggle-status
     */
    public async toggleCollegeStatus(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);
            const { keycloakId } = getUserFromToken(req);

            const college = await collegeRepo.findById(id);
            if (!college) {
                return res.status(404).json({ message: 'College not found' });
            }

            // Verify user is university_admin for this college's university
            const user = await userRepo.findByKeycloakId(keycloakId!);
            if (!user || user.universityId !== college.universityId) {
                return res.status(403).json({ message: 'You can only manage colleges in your university' });
            }

            // Toggle the status: if currently active (1), set to inactive (0), and vice versa
            const newStatus = college.isActive === 1 ? 0 : 1;
            
            await collegeRepo.update(id, { isActive: newStatus });

            return res.status(200).json({
                message: `College ${newStatus === 1 ? 'activated' : 'deactivated'} successfully`,
                college: { ...college, isActive: newStatus }
            });
        } catch (error) {
            logger.error('Error toggling college status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Activate/Deactivate Department (College Admin only)
     * POST /api/organizations/departments/:id/toggle-status
     */
    public async toggleDepartmentStatus(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);
            const { keycloakId } = getUserFromToken(req);

            const department = await departmentRepo.findById(id);
            if (!department) {
                return res.status(404).json({ message: 'Department not found' });
            }

            // Verify user is college_admin for this department's college
            const user = await userRepo.findByKeycloakId(keycloakId!);
            if (!user || user.collegeId !== department.collegeId) {
                return res.status(403).json({ message: 'You can only manage departments in your college' });
            }

            // Toggle the status: if currently active (1), set to inactive (0), and vice versa
            const newStatus = department.isActive === 1 ? 0 : 1;
            
            await departmentRepo.update(id, { isActive: newStatus });

            return res.status(200).json({
                message: `Department ${newStatus === 1 ? 'activated' : 'deactivated'} successfully`,
                department: { ...department, isActive: newStatus }
            });
        } catch (error) {
            logger.error('Error toggling department status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Activate/Deactivate Subject (HOD only)
     * POST /api/organizations/subjects/:id/toggle-status
     */
    public async toggleSubjectStatus(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);
            const { keycloakId } = getUserFromToken(req);

            const subject = await subjectRepo.findById(id);
            if (!subject) {
                return res.status(404).json({ message: 'Subject not found' });
            }

            // Verify user is hod for this subject's department
            const user = await userRepo.findByKeycloakId(keycloakId!);
            if (!user || user.departmentId !== subject.departmentId) {
                return res.status(403).json({ message: 'You can only manage subjects in your department' });
            }

            // Toggle the status: if currently active (1), set to inactive (0), and vice versa
            const newStatus = subject.isActive === 1 ? 0 : 1;
            
            await subjectRepo.update(id, { isActive: newStatus });

            return res.status(200).json({
                message: `Subject ${newStatus === 1 ? 'activated' : 'deactivated'} successfully`,
                subject: { ...subject, isActive: newStatus }
            });
        } catch (error) {
            logger.error('Error toggling subject status:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Update subject details (HOD only)
     * PUT /api/organizations/subjects/:id
     */
    public async updateSubject(req: Request, res: Response): Promise<Response> {
        try {
            const id = param(req.params.id);
            const { code, name, description, credits, year, semester, division, courseId } = req.body;
            const { keycloakId } = getUserFromToken(req);

            // Find the subject
            const subject = await subjectRepo.findById(id);
            if (!subject) {
                return res.status(404).json({ message: 'Subject not found' });
            }

            // Verify user is hod for this subject's department
            const user = await userRepo.findByKeycloakId(keycloakId!);
            if (!user || user.departmentId !== subject.departmentId) {
                return res.status(403).json({ message: 'You can only update subjects in your department' });
            }

            // Check if code is being changed and if it already exists
            if (code && code !== subject.code) {
                const existing = await subjectRepo.findByCode(code);
                if (existing) {
                    return res.status(409).json({ message: 'Subject code already exists' });
                }
            }

            // Update subject
            const updateData: any = {};
            if (code !== undefined) updateData.code = code;
            if (name !== undefined) updateData.name = name;
            if (description !== undefined) updateData.description = description;
            if (credits !== undefined) updateData.credits = credits;
            if (year !== undefined) updateData.year = year;
            if (semester !== undefined) updateData.semester = semester;
            if (division !== undefined) updateData.division = division;
            if (courseId !== undefined) updateData.courseId = courseId;

            await subjectRepo.update(id, updateData);

            // Fetch updated subject
            const updatedSubject = await subjectRepo.findById(id);

            logger.info('Subject updated successfully', {
                subjectId: id,
                code: updatedSubject?.code,
                name: updatedSubject?.name,
                updatedBy: user.id
            });

            return res.status(200).json({
                message: 'Subject updated successfully',
                subject: updatedSubject,
            });
        } catch (error) {
            logger.error('Error updating subject:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * Get available divisions for a department based on subjects assigned to the department
     * GET /api/organizations/departments/:departmentId/divisions
     */
    public async getDivisionsByDepartment(req: Request, res: Response): Promise<Response> {
        try {
            const departmentId = param(req.params.departmentId);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            const user = await userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ message: 'User not found' });
            }

            // Verify user has access to this department (HOD or faculty of the department)
            if (user.role !== 'hod' && user.role !== 'faculty') {
                return res.status(403).json({ message: 'Access denied. Only HOD and faculty can access this endpoint.' });
            }

            if (user.departmentId !== departmentId) {
                return res.status(403).json({ message: 'Access denied. You can only access divisions for your department.' });
            }

            // Get unique divisions from subjects in the department
            const subjectsResult = await subjectRepo.findByDepartment(departmentId, true); // Only active subjects
            const subjects = subjectsResult.subjects;
            const divisions = new Set<string>();

            subjects.forEach(subject => {
                if (subject.division) {
                    // Handle comma-separated divisions (e.g., "A,B,C")
                    const subjectDivisions = subject.division.split(',').map(div => div.trim().toUpperCase());
                    subjectDivisions.forEach(div => {
                        if (div) { // Only add non-empty divisions
                            divisions.add(div);
                        }
                    });
                }
            });

            // If no divisions found from subjects, return default divisions
            if (divisions.size === 0) {
                divisions.add('A');
                divisions.add('B');
                divisions.add('C');
            }

            const sortedDivisions = Array.from(divisions).sort();

            logger.info('Divisions fetched for department', { 
                departmentId, 
                divisions: sortedDivisions,
                subjectsCount: subjects.length,
                requestedBy: user.email 
            });

            return res.status(200).json({ 
                success: true,
                divisions: sortedDivisions,
                message: 'Divisions fetched successfully' 
            });

        } catch (error) {
            logger.error('Error fetching divisions for department:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * PUT /api/organizations/universities/:id/logo
     * @desc    Update university logo (University Admin only)
     */
    public async updateUniversityLogo(req: Request, res: Response): Promise<Response> {
        try {
            const universityId = param(req.params.id);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            // Check if file was uploaded
            if (!req.file) {
                return res.status(400).json({ message: 'No file uploaded' });
            }

            // Verify user is university admin of this university
            const user = await userRepo.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'university_admin') {
                return res.status(403).json({ message: 'Access denied. Only university admins can update logos.' });
            }

            if (user.universityId !== universityId) {
                return res.status(403).json({ message: 'Access denied. You can only update your own university logo.' });
            }

            // Get the relative path for storage
            // req.file.path might be absolute path, extract only the relative part
            let logoPath = req.file.path.replace(/\\/g, '/'); // Normalize path separators
            
            // If path contains 'uploads/', extract from there
            if (logoPath.includes('uploads/')) {
                logoPath = logoPath.substring(logoPath.indexOf('uploads/'));
            }

            // Update university with new logo URL
            const university = await universityRepo.update(universityId, { logoUrl: logoPath });
            if (!university) {
                return res.status(404).json({ message: 'University not found' });
            }

            logger.info('University logo updated', {
                universityId,
                logoPath,
                updatedBy: user.email
            });

            return res.status(200).json({
                success: true,
                message: 'University logo updated successfully',
                logoUrl: logoPath,
                university
            });

        } catch (error) {
            logger.error('Error updating university logo:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    /**
     * PUT /api/organizations/colleges/:id/logo
     * @desc    Update college logo (College Admin only)
     */
    public async updateCollegeLogo(req: Request, res: Response): Promise<Response> {
        try {
            const collegeId = param(req.params.id);
            const { keycloakId } = getUserFromToken(req);

            if (!keycloakId) {
                return res.status(401).json({ message: 'Unauthorized' });
            }

            // Check if file was uploaded
            if (!req.file) {
                return res.status(400).json({ message: 'No file uploaded' });
            }

            // Verify user is college admin of this college
            const user = await userRepo.findByKeycloakId(keycloakId);
            if (!user || user.role !== 'college_admin') {
                return res.status(403).json({ message: 'Access denied. Only college admins can update logos.' });
            }

            if (user.collegeId !== collegeId) {
                return res.status(403).json({ message: 'Access denied. You can only update your own college logo.' });
            }

            // Get the relative path for storage
            // req.file.path might be absolute path, extract only the relative part
            let logoPath = req.file.path.replace(/\\/g, '/'); // Normalize path separators
            
            // If path contains 'uploads/', extract from there
            if (logoPath.includes('uploads/')) {
                logoPath = logoPath.substring(logoPath.indexOf('uploads/'));
            }

            // Update college with new logo URL
            const college = await collegeRepo.update(collegeId, { logoUrl: logoPath });
            if (!college) {
                return res.status(404).json({ message: 'College not found' });
            }

            logger.info('College logo updated', {
                collegeId,
                logoPath,
                updatedBy: user.email
            });

            return res.status(200).json({
                success: true,
                message: 'College logo updated successfully',
                logoUrl: logoPath,
                college
            });

        } catch (error) {
            logger.error('Error updating college logo:', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }
}
