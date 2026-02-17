import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { AchievementTrigger, AchievementConditionType, AchievementMeta } from '../types/achievement.types';

@Entity('achievements')
export class Achievement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  icon?: string; // URL or icon identifier

  @Column({
    type: 'enum',
    enum: AchievementTrigger,
    name: 'trigger_type'
  })
  triggerType!: AchievementTrigger;

  @Column({
    type: 'enum',
    enum: AchievementConditionType,
    name: 'condition_type'
  })
  conditionType!: AchievementConditionType;

  @Column({ 
    type: 'int', 
    name: 'condition_value',
    comment: 'The target value for the condition (e.g., count, streak length, accuracy percentage)'
  })
  conditionValue!: number;

  @Column({ 
    type: 'json', 
    nullable: true,
    comment: 'Additional metadata for filtering and conditions (topic, difficulty, etc.)'
  })
  meta?: AchievementMeta;

  @Column({ 
    type: 'boolean', 
    name: 'is_active', 
    default: true,
    comment: 'Whether this achievement is currently active and can be earned'
  })
  isActive!: boolean;

  @Column({ 
    type: 'int', 
    name: 'points', 
    default: 10,
    comment: 'Points awarded when this achievement is earned'
  })
  points!: number;

  @Column({ 
    type: 'varchar', 
    length: 50, 
    name: 'rarity', 
    default: 'common',
    comment: 'Achievement rarity: common, rare, epic, legendary'
  })
  rarity!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}