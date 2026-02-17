import {
    Entity,
    PrimaryColumn,
    Column,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { User } from './User';
import { Lecture } from './Lecture';
export enum MonthEnum {
    JANUARY = 'January',
    FEBRUARY = 'February',
    MARCH = 'March',
    APRIL = 'April',
    MAY = 'May',
    JUNE = 'June',
    JULY = 'July',
    AUGUST = 'August',
    SEPTEMBER = 'September',
    OCTOBER = 'October',
    NOVEMBER = 'November',
    DECEMBER = 'December',
}
@Entity('attendances')
@Index(['studentId', 'lectureId'], { unique: true }) // Prevent duplicate attendance for same student-lecture
@Index(['facultyId', 'lectureId'], { unique: true })
export class Attendance {
    @PrimaryColumn({ type: 'char', length: 36 })
    id!: string;

    @Column({ type: 'char', length: 36, nullable: true })
    studentId!: string | null;

     // Faculty attendance
    @Column({ type: 'char', length: 36, nullable: true })
    facultyId?: string | null;

    @Column({ type: 'char', length: 36 })
    lectureId!: string;

    @Column({ type: 'enum', enum: ['present', 'absent', 'late'], default: 'absent' })
    status!: string;

    @Column({ type: 'date' })
    date!: string;

    @Column({ type: 'enum', enum: MonthEnum })
    month!: string;

    @Column({ type: 'time' })
    time!: string;

    @Column({ type: 'timestamp' })
    markedAt!: Date; // When the student marked attendance

    @Column({ type: 'text', nullable: true })
    remarks?: string; // Optional remarks (e.g., reason for being late)

    @Column({ type: 'varchar', length: '50', nullable: true })
    location?: string; // Optional: GPS/location data if needed

    @Column({ type: 'tinyint', default: 0 })
    isVerified!: number; // Faculty can verify attendance

    @Column({ type: 'char', length: 36, nullable: true })
    verifiedBy?: string; // Faculty who verified

    @Column({ type: 'timestamp', nullable: true })
    verifiedAt?: Date;

    // Relationships
    @ManyToOne(() => User)
    @JoinColumn({ name: 'studentId' })
    student!: User;

    
    @ManyToOne(() => User, { nullable: true })
    @JoinColumn({ name: 'facultyId' })
    faculty?: User;


    @ManyToOne(() => Lecture)
    @JoinColumn({ name: 'lectureId' })
    lecture!: Lecture;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'verifiedBy' })
    verifier?: User;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
