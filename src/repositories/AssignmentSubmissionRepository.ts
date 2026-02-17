import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { AssignmentSubmission, SubmissionStatus } from "../entities/AssignmentSubmission";
import { StudyMaterial } from "../entities/StudyMaterial";
import { User } from "../entities/User";

export class AssignmentSubmissionRepository {
    private repository: Repository<AssignmentSubmission>;
    private studyMaterialRepository: Repository<StudyMaterial>;
    private userRepository: Repository<User>;

    constructor() {
        this.repository = AppDataSource.getRepository(AssignmentSubmission);
        this.studyMaterialRepository = AppDataSource.getRepository(StudyMaterial);
        this.userRepository = AppDataSource.getRepository(User);
    }

    // Create submission
    async create(data: Partial<AssignmentSubmission>): Promise<AssignmentSubmission> {
        const entity = this.repository.create(data);
        return await this.repository.save(entity);
    }

    // Find by ID
    async findById(id: string): Promise<AssignmentSubmission | null> {
        return await this.repository.findOne({
            where: { id, isActive: 1 },
            relations: ['assignment', 'student', 'subject', 'gradedBy']
        });
    }

    // Find student's submission for a specific assignment
    async findByAssignmentAndStudent(
        assignmentId: string, 
        studentId: string
    ): Promise<AssignmentSubmission | null> {
        return await this.repository.findOne({
            where: { 
                assignmentId, 
                studentId,
                isActive: 1 
            },
            relations: ['assignment', 'student', 'gradedBy'],
            order: { submittedAt: 'DESC' }
        });
    }

    // Get all submissions for an assignment (for faculty/HOD)
    async findByAssignment(
        assignmentId: string,
        isActive: boolean = true
    ): Promise<AssignmentSubmission[]> {
        return await this.repository.find({
            where: { 
                assignmentId,
                isActive: isActive ? 1 : 0
            },
            relations: ['student', 'gradedBy'],
            order: { submittedAt: 'DESC' }
        });
    }

    // Get all submissions by a student (for student dashboard)
    async findByStudent(
        studentId: string,
        isActive: boolean = true
    ): Promise<AssignmentSubmission[]> {
        return await this.repository.find({
            where: { 
                studentId,
                isActive: isActive ? 1 : 0
            },
            relations: ['assignment', 'subject', 'gradedBy'],
            order: { submittedAt: 'DESC' }
        });
    }

    // Get submissions by subject (for reports)
    async findBySubject(
        subjectId: string,
        isActive: boolean = true
    ): Promise<AssignmentSubmission[]> {
        return await this.repository.find({
            where: { 
                subjectId,
                isActive: isActive ? 1 : 0
            },
            relations: ['assignment', 'student', 'gradedBy'],
            order: { submittedAt: 'DESC' }
        });
    }

    // Get submissions by department, year, and semester
    async findByDepartmentYearSemester(
        departmentId: string,
        year?: number,
        semester?: string,
        isActive: boolean = true
    ): Promise<AssignmentSubmission[]> {
        const where: any = { 
            departmentId,
            isActive: isActive ? 1 : 0
        };

        if (year) where.year = year;
        if (semester) where.semester = semester;

        return await this.repository.find({
            where,
            relations: ['assignment', 'student', 'gradedBy'],
            order: { submittedAt: 'DESC' }
        });
    }

    // Get pending (ungraded) submissions
    async findPendingSubmissions(assignmentId: string): Promise<AssignmentSubmission[]> {
        return await this.repository.find({
            where: { 
                assignmentId,
                status: SubmissionStatus.SUBMITTED,
                isActive: 1
            },
            relations: ['student'],
            order: { submittedAt: 'ASC' }
        });
    }

    // Update submission
    async save(entity: AssignmentSubmission): Promise<AssignmentSubmission> {
        return await this.repository.save(entity);
    }

    // Soft delete
    async deactivate(id: string): Promise<void> {
        await this.repository.update(id, { isActive: 0 });
    }

    // Reactivate
    async reactivate(id: string): Promise<void> {
        await this.repository.update(id, { isActive: 1 });
    }

    // Check if student has already submitted
    async hasSubmitted(assignmentId: string, studentId: string): Promise<boolean> {
        const count = await this.repository.count({
            where: { 
                assignmentId, 
                studentId,
                isActive: 1
            }
        });
        return count > 0;
    }

    // Get submission statistics for an assignment
    async getSubmissionStats(assignmentId: string): Promise<{
        totalStudents: number;
        submittedCount: number;
        pendingCount: number;
        gradedCount: number;
        lateSubmissions: number;
        averageMarks?: number;
    }> {
        const submissions = await this.repository.find({
            where: { assignmentId, isActive: 1 }
        });

        // Get assignment details to find total enrolled students
        const assignment = await this.studyMaterialRepository.findOne({
            where: { id: assignmentId }
        });

        if (!assignment) {
            throw new Error('Assignment not found');
        }

        // Count total students in the same department, year, semester, and division
        let totalStudentsQuery = this.userRepository
            .createQueryBuilder('u')
            .where('u.role = :role', { role: 'student' })
            .andWhere('u.departmentId = :departmentId', { departmentId: assignment.departmentId })
            .andWhere('u.isActive = 1');

        if (assignment.year) {
            totalStudentsQuery = totalStudentsQuery.andWhere('u.year = :year', { year: assignment.year });
        }

        if (assignment.semester) {
            totalStudentsQuery = totalStudentsQuery.andWhere('u.semester = :semester', { semester: assignment.semester });
        }

        // Handle division filtering - assignment.division is JSON array
        if (assignment.division) {
            let divisions: string[];
            
            // Handle both string (JSON) and array cases
            if (typeof assignment.division === 'string') {
                try {
                    divisions = JSON.parse(assignment.division);
                } catch {
                    divisions = [assignment.division]; // If not valid JSON, treat as single division
                }
            } else if (Array.isArray(assignment.division)) {
                divisions = assignment.division;
            } else {
                divisions = [String(assignment.division)]; // Convert to string and wrap in array
            }

            if (divisions && divisions.length > 0) {
                const divisionConditions = divisions.map((_, index) => `u.division = :division${index}`).join(' OR ');
                totalStudentsQuery = totalStudentsQuery.andWhere(`(${divisionConditions})`, 
                    divisions.reduce((params, div, index) => {
                        params[`division${index}`] = div;
                        return params;
                    }, {} as any)
                );
            }
        }

        const totalStudents = await totalStudentsQuery.getCount();

        const gradedSubmissions = submissions.filter(s => s.status === SubmissionStatus.GRADED);
        const lateSubmissions = submissions.filter(s => s.status === SubmissionStatus.LATE);
        
        const totalMarks = gradedSubmissions.reduce((sum, s) => sum + (s.marks || 0), 0);
        const averageMarks = gradedSubmissions.length > 0 ? totalMarks / gradedSubmissions.length : undefined;

        return {
            totalStudents,
            submittedCount: submissions.length,
            pendingCount: Math.max(0, totalStudents - submissions.length), // Students who haven't submitted
            gradedCount: gradedSubmissions.length,
            lateSubmissions: lateSubmissions.length,
            averageMarks
        };
    }
}
