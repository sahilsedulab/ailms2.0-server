import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Comment } from './Comment';
import { StudentProfile } from './StudentProfile';
import { Like } from './Like';

@Entity('replies')
export class Reply {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    commentId!: string;

    @ManyToOne(() => Comment, comment => comment.replies, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'commentId' })
    comment!: Comment;

    @Column({ type: 'varchar', length: 36 })
    userId!: string;

    @ManyToOne(() => StudentProfile)
    @JoinColumn({ name: 'userId' })
    user!: StudentProfile;

    @Column({ type: 'text' })
    content!: string;

    @Column({ type: 'int', default: 0 })
    likesCount!: number;

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    @OneToMany(() => Like, like => like.reply)
    likes!: Like[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
