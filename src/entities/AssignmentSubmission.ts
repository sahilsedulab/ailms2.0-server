import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { StudyMaterial } from './StudyMaterial';
import { User } from './User';
import { Subject } from './Subject';

export enum SubmissionStatus {
    SUBMITTED = 'submitted',
    GRADED = 'graded',
    LATE = 'late',
    RESUBMITTED = 'resubmitted'
}

@Entity('assignment_submissions')
export class AssignmentSubmission {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // Link to the Assignment (StudyMaterial with type='assignment')
    @Column({ type: 'varchar', length: 36 })
    assignmentId!: string;

    @ManyToOne(() => StudyMaterial)
    @JoinColumn({ name: 'assignmentId' })
    assignment!: StudyMaterial;

    // Link to Student who submitted
    @Column({ type: 'varchar', length: 36 })
    studentId!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'studentId' })
    student!: User;

    // Link to Subject (for easier querying)
    @Column({ type: 'varchar', length: 36 })
    subjectId!: string;

    @ManyToOne(() => Subject)
    @JoinColumn({ name: 'subjectId' })
    subject!: Subject;

    // Academic context - denormalized for easier querying
    @Column({ type: 'varchar', length: 36 })
    departmentId!: string;

    @Column({ type: 'int', nullable: true })
    year?: number; // Academic year (1, 2, 3, 4)

    @Column({ type: 'varchar', length: 20, nullable: true })
    semester?: string; // Semester (1, 2, 3, 4, 5, 6, 7, 8)

    // Submission file URL
    @Column({ type: 'varchar', length: 500 })
    fileUrl!: string;

    // Optional: Student's comments/notes
    @Column({ type: 'text', nullable: true })
    comments?: string;

    // Submission status
    @Column({ 
        type: 'enum', 
        enum: SubmissionStatus,
        default: SubmissionStatus.SUBMITTED 
    })
    status!: SubmissionStatus;

    // Grading fields
    @Column({ type: 'int', nullable: true })
    marks?: number;

    @Column({ type: 'int', nullable: true })
    totalMarks?: number;

    @Column({ type: 'text', nullable: true })
    feedback?: string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    gradedById?: string;

    @ManyToOne(() => User, { nullable: true })
    @JoinColumn({ name: 'gradedById' })
    gradedBy?: User;

    @Column({ type: 'datetime', nullable: true })
    gradedAt?: Date;

    // Soft delete
    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    @CreateDateColumn()
    submittedAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
