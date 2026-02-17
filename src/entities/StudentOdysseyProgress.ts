import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn, Unique } from 'typeorm';
import { StudentProfile } from './StudentProfile';
import { QuestPath } from './QuestPath';

@Entity('student_odyssey_progress')
@Unique(['studentProfileId', 'subjectName'])
export class StudentOdysseyProgress {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    studentProfileId!: string;

    @Column({ type: 'varchar', length: 255 })
    subjectName!: string;

    @Column({ type: 'varchar', length: 36 })
    currentQuestPathId!: string;

    @Column({ type: 'int', default: 0 })
    experiencePoints!: number;

    @Column({ type: 'varchar', length: 50, default: 'EXPLORING' })
    status!: string; // EXPLORING, BOSS_READY, COMPLETED

    @ManyToOne(() => StudentProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'studentProfileId' })
    studentProfile!: StudentProfile;

    @ManyToOne(() => QuestPath)
    @JoinColumn({ name: 'currentQuestPathId' })
    currentQuestPath!: QuestPath;

    @CreateDateColumn({ 
        type: 'timestamp', 
        precision: 6,
        default: () => 'CURRENT_TIMESTAMP(6)'
    })
    createdAt!: Date;

    @UpdateDateColumn({ 
        type: 'timestamp', 
        precision: 6,
        default: () => 'CURRENT_TIMESTAMP(6)', 
        onUpdate: 'CURRENT_TIMESTAMP(6)'
    })
    updatedAt!: Date;
}