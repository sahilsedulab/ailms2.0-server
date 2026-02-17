import { Entity, Column, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './User';
import { Subject } from './Subject';

/**
 * Junction table entity with metadata for faculty-subject allocations
 * This provides additional information about when and by whom subjects were allocated
 */
@Entity('faculty_subjects')
export class FacultySubject {
    @PrimaryColumn({ type: 'varchar', length: 36 })
    facultyId!: string;

    @PrimaryColumn({ type: 'varchar', length: 36 })
    subjectId!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'facultyId' })
    faculty!: User;

    @ManyToOne(() => Subject)
    @JoinColumn({ name: 'subjectId' })
    subject!: Subject;

    @Column({ type: 'varchar', length: 36, nullable: true, comment: 'User ID of HOD who allocated this subject' })
    allocatedBy?: string; // User ID of HOD who allocated this subject

    @ManyToOne(() => User)
    @JoinColumn({ name: 'allocatedBy' })
    allocator?: User;

    @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP', comment: 'When the subject was allocated to faculty' })
    allocatedAt!: Date;

    @Column({ type: 'tinyint', default: 1, comment: 'Whether this allocation is currently active' })
    isActive!: number;

    @Column({ type: 'text', nullable: true, comment: 'Optional notes about this allocation' })
    notes?: string;

    @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP', comment: 'Last update timestamp' })
    updatedAt!: Date;
}
