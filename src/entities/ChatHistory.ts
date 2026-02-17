import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from './User';

@Entity('chat_histories')
export class ChatHistory {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    userId!: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'userId' })
    user!: User;

    @Column({ type: 'varchar', length: 255 })
    title!: string;

    @Column({ type: 'json' })
    messages!: {
        id: string;
        role: 'user' | 'assistant';
        content: string;
        timestamp: Date;
    }[];

    @Column({ type: 'enum', enum: ['topic_plan', 'general'], default: 'topic_plan' })
    chatType!: string;

    @Column({ type: 'boolean', default: false })
    isArchived!: boolean;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    lastUpdated!: Date;
}
