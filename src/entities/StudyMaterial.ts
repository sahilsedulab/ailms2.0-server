import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Subject } from './Subject';
import { User } from './User';

export enum StudyMaterialType {
    SYLLABUS = 'syllabus',
    ASSIGNMENT = 'assignment',
    PYQ = 'pyq',
    NOTE = 'note'
}

@Entity('study_materials')
export class StudyMaterial {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255 })
    title!: string;

    @Column({ type: 'text', nullable: true })
    description?: string;

    @Column({ 
        type: 'enum', 
        enum: StudyMaterialType,
        default: StudyMaterialType.NOTE 
    })
    type!: StudyMaterialType;

    @Column({ type: 'varchar', length: 500 })
    fileUrl!: string; // URL to S3 or file path

    // Assignment-specific fields
    @Column({ type: 'datetime', nullable: true })
    dueDate?: Date; // Deadline for assignment submission

    @Column({ type: 'tinyint', default: 1 })
    acceptingSubmissions!: number; // 1 = accepting, 0 = closed

    @Column({ type: 'int', nullable: true })
    totalMarks?: number; // Total marks for the assignment

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    // --- Relationships ---

    // Link to Subject
    @Column({ type: 'varchar', length: 36 })
    subjectId!: string;

    @ManyToOne(() => Subject, (subject) => subject.facultyAllocations)
    @JoinColumn({ name: 'subjectId' })
    subject!: Subject;

    // Academic context - denormalized for easier querying
    @Column({ type: 'varchar', length: 36 })
    departmentId!: string;

    @Column({ type: 'int', nullable: true })
    year?: number; // Academic year (1, 2, 3, 4)

    @Column({ type: 'varchar', length: 20, nullable: true })
    semester?: string; // Semester (1, 2, 3, 4, 5, 6, 7, 8)

    @Column({ type: 'json', nullable: true })
    division?: string[]; // Array of divisions (A, B, C, D)

    // Link to Uploader (User)
    @Column({ type: 'varchar', length: 36 })
    uploadedById!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'uploadedById' })
    uploadedBy!: User;

    // Store role at the time of upload for audit
    @Column({ type: 'varchar', length: 50 })
    uploadedByRole!: string;

    @CreateDateColumn()
    createdAt!: Date;
}