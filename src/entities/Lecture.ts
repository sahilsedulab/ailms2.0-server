import {
    Entity,
    PrimaryColumn,
    Column,
    ManyToOne,
    JoinColumn,
    OneToMany,
} from 'typeorm';
import { User } from './User';
import { Subject } from './Subject';
import { Department } from './Department';

@Entity('lectures')
export class Lecture {
    @PrimaryColumn({ type: 'char', length: 36 })
    id!: string;

    @Column({ type: 'varchar', length: 255 })
    title!: string;

    @Column({ type: 'text', nullable: true })
    description?: string;

    @Column({ type: 'date' })
    lectureDate!: Date;

    @Column({ type: 'time' })
    startTime!: string;

    @Column({ type: 'time' })
    endTime!: string;

    @Column({ type: 'enum', enum: ['theory', 'practical', 'tutorial', 'seminar'] })
    lectureType!: string;

    @Column({ type: 'text', nullable: true })
    notes?: string;

    @Column({ type: 'char', length: 36 })
    facultyId!: string;

    @Column({ type: 'char', length: 36 })
    subjectId!: string;

    @Column({ type: 'char', length: 36 })
    departmentId!: string;

    @Column({ type: 'enum', enum: ['1', '2', '3', '4', "5", "6", "7", "8"] })
    semester!: string;

    @Column({ type: 'varchar', length: 50 })
    division!: string;

    @Column({ type: 'int' })
    year!: number;

    @Column({ type: 'enum', enum: ['monday', 'tuesday', 'wednesday', 'thursday', "friday", "saturday"] })
    week_day!: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    location?: string;

    @Column({ type: 'char', length: 36, nullable: true })
    createdBy?: string;

    @Column({ type: 'char', length: 36 })
    universityId!: string;

    @Column({ type: 'char', length: 36 })
    collegeId!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'createdBy' })
    creator?: User;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;

    // foreign Key Relations
    @ManyToOne(() => Department)
    @JoinColumn({ name: 'departmentId' })
    department!: Department;

    @ManyToOne(() => Subject)
    @JoinColumn({ name: 'subjectId' })
    subject!: Subject;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'facultyId' })
    faculty!: User;

    // Attendance records for this lecture
    @OneToMany(() => require('./Attendance').Attendance, (attendance: any) => attendance.lecture)
    attendances?: any[];

    // Online lectures for this lecture
    @OneToMany(() => require('./OnlineLectures').OnlineLecture, (onlineLecture: any) => onlineLecture.lecture)
    onlineLectures?: any[];
}