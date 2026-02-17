import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm';
import { Test } from './Test';
import { User } from './User';

export enum AttemptStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  SUBMITTED = 'SUBMITTED',
  EVALUATED = 'EVALUATED',
  VIOLATEDRULES = 'VIOLATEDRULES',
}

@Entity('test_attempts')
export class TestAttempt {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'uuid' })
  testId!: string;

  @ManyToOne(() => Test, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'testId' })
  test!: Test;

  @Column({ type: 'enum', enum: AttemptStatus, default: AttemptStatus.SUBMITTED })
  status!: AttemptStatus;

  @Column({ type: 'varchar', nullable: true })
  division?: string;

  @Column({ type: 'varchar', nullable: true })
  semester?: string;

  @Column({ type: 'int', nullable: true })
  year?: number;

  @Column({ type: 'int', default: null })
  totalMarks!: number;

  @Column({ type: 'timestamp', nullable: true })
  submittedAt?: Date;

  @CreateDateColumn()
  startedAt!: Date;
}
