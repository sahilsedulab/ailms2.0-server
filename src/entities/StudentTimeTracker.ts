import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from "typeorm";
import { User } from "./User";
import { FeatureCode } from "../types/studentFeature.type";
@Entity('feature_time_tracking')
@Unique(['user', 'feature'])
export class StudentTimeTracking {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    type: 'enum',
    enum: FeatureCode,
  })
  feature!: FeatureCode;

  @Column({ type: 'date' })
  trackedDate!: string; // This will now represent the last active date

  @Column({ type: 'int', default: 0 })
  timeSpent!: number; // seconds for current day

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
