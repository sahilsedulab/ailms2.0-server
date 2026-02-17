import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { User } from '../entities/User';

/**
 * TopicPlanRepository - Simplified for Pure AI Chatbot
 * Only provides student academic context, no plan/task management
 */
export class TopicPlanRepository {
    private userRepo: Repository<User>;

    constructor() {
        this.userRepo = AppDataSource.getRepository(User);
    }

    /**
     * Gathers precise academic context for the AI Prompt.
     * Optimized: Uses bidirectional relations to fetch User, Dept, and Subjects in one go.
     */
    async getStudentAcademicContext(userId: string) {
        // Fetch everything in one query using the reverse references
        const user = await this.userRepo.findOne({
            where: { id: userId },
            relations: [
                'department', 
                'department.subjects'
            ]
        });

        // 1. Validation
        if (!user || !user.department || !user.year || !user.semester) {
            throw new Error("Student academic profile (Year, Semester, or Department) is incomplete.");
        }

        // 2. Filter subjects for the student's current Year and Semester
        // Since user.department.subjects contains ALL department subjects, we filter here
        const currentSubjects = (user.department.subjects || []).filter((s: any) => 
            s.year === user.year && 
            s.semester === user.semester && 
            s.isActive === 1
        );

        // 3. Return structured context for Gemini
        return {
            studentName: user.fullname,
            department: user.department.name,
            year: user.year,
            semester: user.semester,
            subjects: currentSubjects.map((s: any) => ({
                name: s.name,
                code: s.code,
                description: s.description
            }))
        };
    }
}