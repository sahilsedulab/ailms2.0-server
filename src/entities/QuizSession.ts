import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany, CreateDateColumn, UpdateDateColumn } from "typeorm";
import { StudentProfile } from "./StudentProfile";
import { QuizTurn } from "./QuizTurn";

@Entity('quiz_sessions')
export class QuizSession {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    // Link back to the student
    @ManyToOne(() => StudentProfile, student => student.quizSessions)
    studentProfile!: StudentProfile;

    @Column({ type: 'varchar', length: 50 })
    topic!: string; // e.g., "Node.js Basics" or "Ancient History"

    @Column({ type: 'int', default: 0 })
    totalScore!: number; // e.g., 8 out of 10

    @Column({ type: 'int', default: 0 })
    maxScore!: number; // e.g., 10

    @Column({ type: 'varchar', length: 20, default: 'medium' })
    difficulty!: string; // easy, medium, hard

    // TRACKING TOKEN CONSUMPTION
    // Sum of all tokens used in this entire session (Generation + Voice)
    @Column({ type: 'int', default: 0 })
    totalTokensConsumed!: number; 

    @Column({ type: 'enum', enum: ['IN_PROGRESS', 'COMPLETED', 'ABANDONED'], default: 'IN_PROGRESS' })
    status!: string;

    @OneToMany(() => QuizTurn, turn => turn.session)
    turns!: QuizTurn[];

    @CreateDateColumn()
    startedAt!: Date;

    @UpdateDateColumn()
    completedAt!: Date;
}