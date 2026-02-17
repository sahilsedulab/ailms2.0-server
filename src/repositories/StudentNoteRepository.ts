import AppDataSource from "../ormconfig";
import { StudentNote } from "../entities/StudentNote";

export const StudentNoteRepository = AppDataSource.getRepository(StudentNote).extend({
  /**
   * Find all notes for a specific student
   */
  async findByStudentId(studentId: string): Promise<StudentNote[]> {
    return this.find({
      where: { studentId },
      order: { createdAt: "DESC" },
    });
  },

  /**
   * Find a note by ID and student ID (for security)
   */
  async findByIdAndStudentId(
    id: string,
    studentId: string
  ): Promise<StudentNote | null> {
    return this.findOne({
      where: { id, studentId },
    });
  },

  /**
   * Delete a note by ID and student ID (for security)
   */
  async deleteByIdAndStudentId(
    id: string,
    studentId: string
  ): Promise<boolean> {
    const result = await this.delete({ id, studentId });
    return (result.affected ?? 0) > 0;
  },
});
