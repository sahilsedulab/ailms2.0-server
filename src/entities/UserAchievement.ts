import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Achievement } from './Achievement';

@Entity('user_achievements')
@Index(['userId', 'achievementId'], { unique: true }) // Prevent duplicate achievements
@Index(['userId']) // For efficient user queries
@Index(['achievementId']) // For efficient achievement queries
export class UserAchievement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ 
    type: 'varchar', 
    length: 255, 
    name: 'user_id',
    comment: 'Keycloak user ID'
  })
  userId!: string;

  @Column({ 
    type: 'int', 
    name: 'achievement_id'
  })
  achievementId!: number;

  @ManyToOne(() => Achievement, { eager: true })
  @JoinColumn({ name: 'achievement_id' })
  achievement!: Achievement;

  @Column({ 
    type: 'json', 
    nullable: true,
    comment: 'Additional data about how the achievement was earned (score, accuracy, etc.)'
  })
  earnedData?: {
    score?: number;
    accuracy?: number;
    streak?: number;
    metadata?: { [key: string]: any };
  };

  @CreateDateColumn({ name: 'earned_at' })
  earnedAt!: Date;
}