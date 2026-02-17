import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Post } from './Post';
import { Comment } from './Comment';
import { Reply } from './Reply';
import { Story } from './Story';
import { StudentProfile } from './StudentProfile';

export enum LikeableType {
    POST = 'post',
    COMMENT = 'comment',
    REPLY = 'reply',
    STORY = 'story'
}

@Entity('likes')
@Index(['likeableType', 'likeableId', 'userId'], { unique: true }) // Prevent duplicate likes
@Index(['likeableType', 'likeableId']) // For counting likes
export class Like {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // Polymorphic relationship - what is being liked
    @Column({
        type: 'enum',
        enum: LikeableType
    })
    likeableType!: LikeableType;

    @Column({ type: 'varchar', length: 36 })
    likeableId!: string;

    // Legacy postId for backward compatibility (can be removed after migration)
    @Column({ type: 'varchar', length: 36, nullable: true })
    postId?: string;

    @ManyToOne(() => Post, post => post.likes, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'postId' })
    post?: Post;

    // New relations for comments and replies
    @Column({ type: 'varchar', length: 36, nullable: true })
    commentId?: string;

    @ManyToOne(() => Comment, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'commentId' })
    comment?: Comment;

    @Column({ type: 'varchar', length: 36, nullable: true })
    replyId?: string;

    @ManyToOne(() => Reply, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'replyId' })
    reply?: Reply;

    @Column({ type: 'varchar', length: 36, nullable: true })
    storyId?: string;

    @ManyToOne(() => Story, story => story.likes, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'storyId' })
    story?: Story;

    // Who liked it
    @Column({ type: 'varchar', length: 36 })
    userId!: string;

    @ManyToOne(() => StudentProfile)
    @JoinColumn({ name: 'userId' })
    user!: StudentProfile;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;
}
