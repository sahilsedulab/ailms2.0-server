import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { User } from './User';

export enum StudyPlanStatus {
    ACTIVE = 'active',
    COMPLETED = 'completed',
    ARCHIVED = 'archived'
}

export enum StudyPlanDifficulty {
    EASY = 'easy',
    MODERATE = 'moderate',
    INTENSIVE = 'intensive'
}

export interface DailySchedule {
    day: string; // Monday, Tuesday, etc.
    subjects: {
        subjectName: string;
        subjectCode: string;
        timeSlot: string; // e.g., "9:00 AM - 11:00 AM"
        topics: string[];
        duration: number; // in minutes
    }[];
    totalStudyHours: number;
}

export interface WeeklyGoal {
    week: number;
    startDate: string;
    endDate: string;
    subjects: {
        subjectName: string;
        subjectCode: string;
        topics: string[];
        hoursAllocated: number;
        completed: boolean;
    }[];
}

@Entity('study_plans')
@Index(['userId', 'status'])
@Index(['createdAt'])
export class StudyPlan {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    userId!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'userId' })
    user!: User;

    // Academic Context (Auto-fetched from user profile)
    @Column({ type: 'varchar', length: 36 })
    departmentId!: string;

    @Column({ type: 'varchar', length: 255 })
    departmentName!: string;

    @Column({ type: 'int' })
    year!: number;

    @Column({ type: 'varchar', length: 20 })
    semester!: string;

    // Plan Configuration
    @Column({ type: 'varchar', length: 255 })
    planName!: string; // e.g., "Semester 5 Study Plan - Nov 2024"

    @Column({ type: 'text', nullable: true })
    description?: string;

    @Column({ 
        type: 'enum', 
        enum: StudyPlanDifficulty,
        default: StudyPlanDifficulty.MODERATE 
    })
    difficulty!: StudyPlanDifficulty;

    @Column({ type: 'date' })
    startDate!: Date;

    @Column({ type: 'date' })
    endDate!: Date;

    @Column({ type: 'int', default: 0 })
    totalWeeks!: number;

    // Subjects included in this plan
    @Column({ type: 'json' })
    subjects!: {
        id: string;
        code: string;
        name: string;
        credits: number;
        hoursPerWeek: number;
    }[];

    // AI-Generated Schedule
    @Column({ type: 'json' })
    dailySchedule!: DailySchedule[];

    @Column({ type: 'json' })
    weeklyGoals!: WeeklyGoal[];

    // AI-Generated Study Tips & Recommendations
    @Column({ type: 'json', nullable: true })
    studyTips?: {
        general: string[];
        subjectSpecific: {
            subjectName: string;
            tips: string[];
        }[];
    };

    @Column({ type: 'json', nullable: true })
    examPreparationStrategy?: {
        timeline: string;
        focusAreas: string[];
        revisionSchedule: string[];
    };

    // Progress Tracking
    @Column({ type: 'int', default: 0 })
    completedWeeks!: number;

    @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
    overallProgress!: number; // Percentage 0-100

    @Column({ 
        type: 'enum', 
        enum: StudyPlanStatus,
        default: StudyPlanStatus.ACTIVE 
    })
    status!: StudyPlanStatus;

    // AI Generation Metadata
    @Column({ type: 'varchar', length: 50, default: 'ollama' })
    generatedBy!: string; // 'ollama' or 'gemini'

    @Column({ type: 'varchar', length: 100, nullable: true })
    aiModel?: string; // e.g., 'llama3.2:3b'

    @Column({ type: 'int', nullable: true })
    generationTimeMs?: number; // Time taken to generate

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
