import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Test } from './Test';
import { User } from './User';

export enum QuestionType {
  TEXT = 'TEXT',
  MCQ = 'MCQ',
  CHECKBOX = 'CHECKBOX',
}

export type QuestionOption = {
  id: number;
  label: string;
};

export type CorrectAnswer = {
  id: number;
  label: string; 
};


@Entity('questions')
export class Question {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text', nullable: false })
  question!: string;

  @Column({ type: 'uuid' })
  testId!: string;

  @ManyToOne(() => Test, (test) => test.questions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'testId' })
  test!: Test;

  @Column({ type: 'simple-json', nullable: true})
  options!: QuestionOption[];

  @Column({type: 'simple-json',nullable: true })
  correctAnswers!: CorrectAnswer[];

  @Column({ type: 'int', nullable: false })
  marks!: number;

  @Column({ type: 'enum', enum: QuestionType, nullable: false })
  type!: QuestionType;

  @Column({ type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => User, (user) => user.createdQuestions, {
    onDelete: 'RESTRICT',
  })
  
  @JoinColumn({ name: 'createdBy' })
  creator!: User;

  @CreateDateColumn()
  createdAt!: Date;
}
