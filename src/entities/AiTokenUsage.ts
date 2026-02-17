import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';
import logger from '../utils/logger';

export enum UserType {
  STUDENT = 'STUDENT',
  FACULTY = 'FACULTY'
}

@Entity('ai_token_usage')
export class AiTokenUsage {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255, name: 'user_id' })
  userId!: string; // Keycloak user ID

  @Column({
    type: 'enum',
    enum: UserType,
    name: 'user_type'
  })
  userType!: UserType;

  @Column({ type: 'varchar', length: 255 })
  feature!: string; // AI feature identifier (e.g., 'ai_doubt', 'ai_quiz', 'study_plan')

  @Column({ type: 'bigint', name: 'tokens_used', transformer: {
    to: (value: number) => value,
    from: (value: string | number) => {
      // Handle bigint values that come back as strings from MySQL
      if (typeof value === 'string') {
        const parsed = parseInt(value, 10);
        if (isNaN(parsed)) {
          logger.warn('[AiTokenUsage Entity] Invalid bigint value from database', { value });
          return 0;
        }
        return parsed;
      }
      return value;
    }
  } })
  tokensUsed!: number;

  @Column({ type: 'int', name: 'usage_count', default: 1 })
  usageCount!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}