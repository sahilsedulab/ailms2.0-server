import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Challenge } from './Challenge';

@Entity('challenge_questions')
export class ChallengeQuestion {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    challengeId!: string;

    @ManyToOne(() => Challenge, challenge => challenge.questions, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'challengeId' })
    challenge!: Challenge;

    @Column({ type: 'text' })
    questionText!: string;

    // Store options as JSON ["Option A", "Option B", ...]
    @Column({ type: 'json' })
    options!: string[];

    @Column({ type: 'varchar', length: 255 })
    correctAnswer!: string;

    @Column({ type: 'text', nullable: true })
    explanation?: string; // Optional explanation for after-game review

    @Column({ type: 'int' })
    orderIndex!: number; // To keep questions in sequence 1,2,3,4,5
}