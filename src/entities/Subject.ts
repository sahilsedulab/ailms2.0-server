import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { User } from './User';
import { Test } from './Test';
import { Course } from './Course';

@Entity('subjects')
export class Subject {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255, unique: true })
    code!: string; // e.g., "SUB001"

    @Column({ type: 'varchar', length: 255 })
    name!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    description?: string;

    @Column({ type: 'int', nullable: true })
    credits?: number;

    @Column({ type: 'varchar', length: 36, nullable: true })
    createdBy?: string; // User ID who created this subject

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    // Foreign keys
    @Column({ type: 'varchar', length: 36 })
    universityId!: string;

    @Column({ type: 'varchar', length: 36 })
    collegeId!: string;

    @Column({ type: 'varchar', length: 36 })
    departmentId!: string;

    // Course ID - optional, subject can belong to a course
    @Column({ type: 'varchar', length: 36, nullable: true })
    courseId?: string;

    // Academic year and semester for this subject
    @Column({ type: 'int', nullable: true })
    year?: number; // 1, 2, 3, 4 (for undergraduate)

    @Column({ type: 'varchar', length: 20, nullable: true })
    semester?: string; // 1, 2, 3, 4, 5, 6, 7, 8 or "Fall", "Spring", etc.

    @Column({ type: 'varchar', length: 255, nullable: true })
    division?: string; // Division(s) - can be comma-separated like "A,B,C"

    // Relationships (using lazy loading to avoid circular dependencies)
    @ManyToOne(() => require('./Department').Department, (department: any) => department.subjects)
    @JoinColumn({ name: 'departmentId' })
    department?: any;

    @ManyToOne(() => Course, (course: any) => course.subjects, { nullable: true })
    @JoinColumn({ name: 'courseId' })
    course?: Course;

    // Faculty allocations with metadata
    // Use OneToMany to FacultySubject entity to access metadata
    @OneToMany(() => require('./FacultySubject').FacultySubject, (fs: any) => fs.subject)
    facultyAllocations?: any[];

    @OneToMany(() => Test, (test) => test.subject)
    tests!: Test[];

    // Convenience property: Get faculties array (without metadata)
    // This is a virtual property, not stored in DB
    // Use facultyAllocations if you need metadata (allocatedBy, allocatedAt, etc.)
    get faculties(): User[] | undefined {
        return this.facultyAllocations?.map((fs: any) => fs.faculty).filter(Boolean);
    }

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
