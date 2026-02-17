import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Post } from './Post';
import { StudentProfile } from './StudentProfile';
import { Reply } from './Reply';
import { Like } from './Like';

@Entity('comments')
export class Comment {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    postId!: string;

    @ManyToOne(() => Post, post => post.comments, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'postId' })
    post!: Post;

    @Column({ type: 'varchar', length: 36 })
    userId!: string;

    @ManyToOne(() => StudentProfile)
    @JoinColumn({ name: 'userId' })
    user!: StudentProfile;

    @Column({ type: 'text' })
    content!: string;

    @Column({ type: 'int', default: 0 })
    repliesCount!: number;

    @Column({ type: 'int', default: 0 })
    likesCount!: number;

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    @OneToMany(() => Reply, reply => reply.comment)
    replies!: Reply[];

    @OneToMany(() => Like, like => like.comment)
    likes!: Like[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
