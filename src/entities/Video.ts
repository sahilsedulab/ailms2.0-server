import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    CreateDateColumn,
    UpdateDateColumn
} from "typeorm";
import { Department } from './Department';
import { University } from './University';

@Entity("videos")
export class Videos {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    youtubeVideoId?: string;

    @Column({ type: 'json', nullable: true })
    division?: string[]; // Array of divisions (A, B, C, D, etc.)

    @Column({ type: 'varchar', nullable: true })
    semester?: string;

    @Column({ type: 'int', nullable: true })
    year?: number; // Academic year (1, 2, 3, 4)

    @Column({ type: 'varchar', length: 36, nullable: true })
    departmentId?: string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    universityId?: string;

    @Column({ type: 'varchar', length: 36, nullable: true })
    courseId?: string; // Course/Subject ID for filtering

    // Foreign Key Relations
    @ManyToOne(() => Department, (department) => department.videos, { nullable: true })
    @JoinColumn({ name: 'departmentId' })
    department?: Department;

    @ManyToOne(() => University, (university) => university.videos, { nullable: true })
    @JoinColumn({ name: 'universityId' })
    university?: University;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}