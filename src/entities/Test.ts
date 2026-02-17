import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { Subject } from './Subject';
import { User } from './User';
import { Question } from './Questions';

export enum TestStatus {
  DRAFT = 'DRAFT',
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

@Entity('tests')
export class Test {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'text' })
  testname!: string;

  @Column({ type: 'varchar' })
  division!: string;

  @Column({ type: 'varchar' })
  semester!: string;

  @Column({ type: 'int', nullable: true })
  year?: number;

  // 🔗 Subject
  @Column({ type: 'uuid' })
  subjectId!: string;

  @ManyToOne(() => Subject, (subject) => subject.tests, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject!: Subject;

  // 🔗 Creator (STRICT OWNERSHIP)
  @Column({ type: 'uuid' })
  createdBy!: string;

  @ManyToOne(() => User, (user) => user.test, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'createdBy' })
  creator!: User;

  // ⏱ Duration (minutes)
  @Column({ type: 'int' })
  test_duration!: number;

  @OneToMany(() => Question, (question) => question.test)
  questions!: Question[];

  @Column({ type: 'time' })
  time!: string;

  @Column({ type: 'date' })
  date!: string;

  @Column({
    type: 'enum',
    enum: TestStatus,
    default: TestStatus.DRAFT,
  })
  status!: TestStatus;

  @CreateDateColumn()
  createdAt!: Date;
}
