import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique } from 'typeorm';
import { Challenge } from './Challenge';
import { StudentProfile } from './StudentProfile';

@Entity('challenge_attempts')
@Unique(['challengeId', 'studentId']) // A student can only play a specific challenge once
export class ChallengeAttempt {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    challengeId!: string;

    @ManyToOne(() => Challenge, challenge => challenge.attempts, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'challengeId' })
    challenge!: Challenge;

    @Column({ type: 'varchar', length: 36 })
    studentId!: string;

    @ManyToOne(() => StudentProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'studentId' })
    student!: StudentProfile;

    @Column({ type: 'int' })
    score!: number;

    // Total time taken in seconds (useful for tie-breaking)
    @Column({ type: 'int' })
    timeTaken!: number;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    completedAt!: Date;
}