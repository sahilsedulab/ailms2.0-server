import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { User } from './User';

@Entity('ai_doubt_documents')
export class AiDoubtDocument {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255 })
    filename!: string;

    @Column({ type: 'varchar', length: 255 })
    originalName!: string;

    @Column({ type: 'longtext' })
    text!: string;

    @Column({ type: 'varchar', length: 36 })
    userId!: string;

    @ManyToOne(() => User, { nullable: false })
    @JoinColumn({ name: 'userId' })
    user!: User;

    @Column({ type: 'tinyint', default: 0 })
    processed!: number;

    @Column({ type: 'varchar', length: 500, nullable: true })
    geminiFileUri?: string;

    @Column({ type: 'varchar', length: 500, nullable: true })
    geminiFileName?: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    geminiFileMimeType?: string;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    uploadedAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
