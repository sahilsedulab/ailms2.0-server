import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, Index } from 'typeorm';
import { StudentProfile } from './StudentProfile';
import { ChallengeQuestion } from './ChallengeQuestion';
import { ChallengeAttempt } from './ChallengeAttempt';

export enum ChallengeStatus {
    PENDING = 'pending',           // Created, waiting for opponent
    IN_PROGRESS = 'in_progress',   // Opponent accepted, game is live
    COMPLETED = 'completed',       // Both finished
    EXPIRED = 'expired',           // Opponent didn't reply in time
    DECLINED = 'declined'          // Opponent said no
}

@Entity('challenges')
@Index(['challengerId', 'opponentId'])
export class Challenge {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // The student who initiated the challenge
    @Column({ type: 'varchar', length: 36 })
    challengerId!: string;

    @ManyToOne(() => StudentProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'challengerId' })
    challenger!: StudentProfile;

    // The student receiving the challenge
    @Column({ type: 'varchar', length: 36 })
    opponentId!: string;

    @ManyToOne(() => StudentProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'opponentId' })
    opponent!: StudentProfile;

    @Column({ type: 'varchar', length: 100 })
    subject!: string; // e.g., "Physics"

    @Column({ type: 'varchar', length: 100 })
    topic!: string; // e.g., "Quantum Mechanics"

    @Column({
        type: 'enum',
        enum: ChallengeStatus,
        default: ChallengeStatus.PENDING
    })
    status!: ChallengeStatus;

    // Stores who won (Null if pending/tie)
    @Column({ type: 'varchar', length: 36, nullable: true })
    winnerId?: string;

    @ManyToOne(() => StudentProfile, { nullable: true })
    @JoinColumn({ name: 'winnerId' })
    winner?: StudentProfile;

    // Relations
    @OneToMany(() => ChallengeQuestion, question => question.challenge)
    questions!: ChallengeQuestion[];

    @OneToMany(() => ChallengeAttempt, attempt => attempt.challenge)
    attempts!: ChallengeAttempt[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', nullable: true })
    completedAt?: Date;
}