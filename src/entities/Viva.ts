// entities/Viva.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import { Subject } from './Subject';
import { User } from './User';

export enum VivaStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  EXPIRED = 'EXPIRED',
  COMPLETED = 'COMPLETED',
}

@Entity('viva')
@Index(['facultyId', 'studentId'])
@Index(['expiresAt'])
export class Viva {

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  facultyId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'facultyId' })
  faculty!: User;

  @Column({ type: 'uuid' })
  studentId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student!: User;

  @Column({ type: 'varchar', length: 255 })
  subjectId!: string;

  @ManyToOne(() => Subject)
  @JoinColumn({ name: 'subjectId' })
  subject!: Subject;

  @Column({ type: 'varchar', length: 255, unique: true })
  roomName!: string;

  @Column({ type: 'timestamp' })
  startedAt!: Date;

  @Column({ type: 'timestamp' })
  expiresAt!: Date;

  @Column({ type: 'enum', enum: VivaStatus, default: VivaStatus.IN_PROGRESS })
  status!: VivaStatus;

  @Column({ type: 'boolean', default: true })
  facultyJoined!: boolean;

  @Column({ type: 'boolean', default: false })
  studentJoined!: boolean;

  @Column({ type: 'varchar', length: 255, nullable: true })
  closedReason?: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
