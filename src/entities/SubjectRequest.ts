import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './User';
import { Subject } from './Subject';

@Entity('subject_requests')
export class SubjectRequest {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    facultyId!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'facultyId' })
    faculty!: User;

    @Column({ type: 'varchar', length: 36 })
    subjectId!: string;

    @ManyToOne(() => Subject)
    @JoinColumn({ name: 'subjectId' })
    subject!: Subject;

    @Column({ type: 'varchar', length: 36 })
    departmentId!: string; // Department that owns the subject

    @Column({ type: 'text', nullable: true })
    message?: string; // Optional message from faculty

    @Column({ type: 'varchar', length: 20, default: 'pending' })
    status!: string; // pending, approved, rejected

    @Column({ type: 'varchar', length: 36, nullable: true })
    reviewedBy?: string; // HOD who reviewed the request

    @Column({ type: 'datetime', nullable: true })
    reviewedAt?: Date;

    @Column({ type: 'text', nullable: true })
    rejectionReason?: string;

    @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
