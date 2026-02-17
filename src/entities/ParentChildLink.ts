import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './User';

@Entity('parent_child_links')
export class ParentChildLink {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    parentId!: string;

    @Column({ type: 'varchar', length: 36 })
    studentId!: string;

    @Column({ type: 'varchar', length: 255 })
    studentEmail!: string; // Store for reference

    @Column({ type: 'varchar', length: 255, comment: 'Type of relationship: mother, father, guardian' })
    relationshipType!: string; // mother, father, guardian

    // HOD Approval
    @Column({ type: 'tinyint', default: 0 })
    isHodApproved!: number;

    @Column({ type: 'varchar', length: 255, nullable: true })
    hodApprovedBy?: string; // Keycloak ID of HOD

    @Column({ type: 'timestamp', nullable: true })
    hodApprovedAt?: Date;

    // Student Approval
    @Column({ type: 'tinyint', default: 0 })
    isStudentApproved!: number;

    @Column({ type: 'timestamp', nullable: true })
    studentApprovedAt?: Date;

    // Rejection tracking
    @Column({ type: 'tinyint', default: 0 })
    isRejected!: number;

    @Column({ type: 'varchar', length: 255, nullable: true })
    rejectedBy?: string; // Who rejected (HOD or student)

    @Column({ type: 'timestamp', nullable: true })
    rejectedAt?: Date;

    @Column({ type: 'text', nullable: true })
    rejectionReason?: string;

    // Status: pending, hod_approved, fully_approved, rejected
    @Column({ type: 'varchar', length: 255, default: 'pending' })
    status!: string;

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    // Relationships
    @ManyToOne(() => User, { nullable: false })
    @JoinColumn({ name: 'parentId' })
    parent?: User;

    @ManyToOne(() => User, { nullable: false })
    @JoinColumn({ name: 'studentId' })
    student?: User;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
