import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    Index,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { User } from './User';
import { Subject } from './Subject';

@Entity('viva_schedules')
@Index(['facultyId'])
@Index(['subjectId'])
@Index(['studentId'])
@Index(['scheduledDate'])
export class VivaSchedule {

    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // Faculty who created the schedule
    @Index()
    @Column({ type: 'uuid' })
    facultyId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'facultyId' })
    faculty!: User;

    // Student for whom the schedule is created
    @Index()
    @Column({ type: 'uuid' })
    studentId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'studentId' })
    student!: User;

    // Subject for the viva
    @Index()
    @Column({ type: 'uuid' })
    subjectId!: string;

    @ManyToOne(() => Subject, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'subjectId' })
    subject!: Subject;

    @Column({ type: 'date' })
    scheduledDate!: Date;

    @Column({ type: 'time' })
    scheduledTime!: string;

    @Column({ type: 'varchar', length: 255 })
    message!: string;

    @Column({ type: 'text' })
    description!: string;

    @Column({ type: 'uuid', nullable: true })
    departmentId?: string;

    @Column({ type: 'uuid', nullable: true })
    collegeId?: string;

    @Column({ type: 'uuid', nullable: true })
    universityId?: string;

    // Status
    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
