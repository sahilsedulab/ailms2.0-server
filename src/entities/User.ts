import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Subject } from './Subject';
import { Test } from './Test';
import { Question } from './Questions';

@Entity('users')
export class User {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255, unique: true })
    keycloakId!: string; // Store Keycloak user ID for reference

    @Column({ type: 'varchar', length: 255, unique: true })
    email!: string;

    @Column({ type: 'varchar', length: 255 })
    fullname!: string;

    @Column({ type: 'varchar', length: 255 })
    mobileNumber!: string;

    @Column({ type: 'varchar', length: 255 })
    role!: string; // super_admin, university_admin, college_admin, hod, faculty, student,parent

    // Approval workflow fields
    @Column({ type: 'tinyint', default: 0 })
    isApproved!: number; // Whether the user is approved by their manager

    @Column({ type: 'varchar', length: 255, nullable: true })
    approvedBy?: string; // Keycloak ID of the approver

    @Column({ type: 'timestamp', nullable: true })
    approvedAt?: Date; // When the user was approved

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number; // Can be used to disable users

    // Rejection tracking
    @Column({ type: 'tinyint', default: 0 })
    isRejected!: number; // Whether the user was rejected by their manager

    @Column({ type: 'varchar', length: 255, nullable: true })
    rejectedBy?: string; // Keycloak ID of the rejector

    @Column({ type: 'timestamp', nullable: true })
    rejectedAt?: Date; // When the user was rejected

    @Column({ type: 'text', nullable: true })
    rejectionReason?: string; // Reason for rejection

    // Optional role-specific fields (Foreign keys)
    @Column({ type: 'varchar', length: 36, nullable: true })
    universityId?: string;

    @Column({type : 'varchar',length : 255 , nullable : true})
    universityName?:string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    collegeId?: string;

    @Column({type : 'varchar',length : 255 , nullable : true})
    collegeName?:string;

    @Column({ type:'varchar', nullable: true })
    division?: string;

    @Column({ type:'varchar', nullable: true })
    semester?: string;
    
    @Column({ type: 'varchar', length: 36, nullable: true })
    departmentId?: string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    courseId?: string;

    @Column({ type: 'int', nullable: true })
    year?: number;

    @OneToMany(() => Test, (test) => test.creator)
    test!: Test[];

    @OneToMany(() => Question, (question) => question.creator)
    createdQuestions!: Question[];

    // Faculty-Subject allocations with metadata
    // Use OneToMany to FacultySubject entity to access metadata
    @OneToMany(() => require('./FacultySubject').FacultySubject, (fs: any) => fs.faculty)
    facultySubjects?: any[];

    // Convenience property: Get subjects array (without metadata)
    // This is a virtual property, not stored in DB
    // Use facultySubjects if you need metadata (allocatedBy, allocatedAt, etc.)
    get subjects(): Subject[] | undefined {
        return this.facultySubjects?.map((fs: any) => fs.subject).filter(Boolean);
    }

    // Relationships (using lazy loading to avoid circular dependencies)
    @ManyToOne(() => require('./University').University, (university: any) => university.users, { nullable: true })
    @JoinColumn({ name: 'universityId' })
    university?: any;

    @ManyToOne(() => require('./College').College, (college: any) => college.users, { nullable: true })
    @JoinColumn({ name: 'collegeId' })
    college?: any;

    @ManyToOne(() => require('./Department').Department, (department: any) => department.users, { nullable: true })
    @JoinColumn({ name: 'departmentId' })
    department?: any;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
