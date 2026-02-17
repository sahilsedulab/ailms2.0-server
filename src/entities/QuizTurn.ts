import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, CreateDateColumn } from "typeorm";
import { QuizSession } from "./QuizSession";

@Entity('quiz_turns')
export class QuizTurn {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @ManyToOne(() => QuizSession, session => session.turns)
    session!: QuizSession;

    // -------------------------------------------------------
    // AI GENERATION DATA (The "Teacher")
    // -------------------------------------------------------
    @Column({ type: "text" })
    questionText!: string;

    @Column({ type: "json", nullable: true })
    options!: string[]; // Multiple choice options

    @Column({ type: "text" })
    correctAnswer!: string;

    @Column({ type: "text", nullable: true })
    aiAudioUrl!: string; // URL to the generated TTS audio file

    // -------------------------------------------------------
    // STUDENT RESPONSE DATA (The "Student")
    // -------------------------------------------------------
    @Column({ type: "text", nullable: true })
    studentAudioUrl!: string; // URL to the uploaded student voice

    @Column({ type: "text", nullable: true })
    transcribedText!: string; // What the AI "heard" the student say

    @Column({ type: "boolean", default: false })
    isCorrect!: boolean;

    // -------------------------------------------------------
    // COST TRACKING
    // -------------------------------------------------------
    // Track tokens for this specific turn (Prompt + Completion + STT)
    @Column({ type: "int", default: 0 })
    tokensUsed!: number;

    @CreateDateColumn()
    createdAt!: Date;
}