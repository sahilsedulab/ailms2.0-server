import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { StudentProfile } from './StudentProfile';
import { Like } from './Like';
import { Comment } from './Comment';

export enum PostType {
    TEXT = 'text',
    IMAGE = 'image',
    VIDEO = 'video',
    MIXED = 'mixed'
}

@Entity('posts')
export class Post {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    authorId!: string;

    @ManyToOne(() => StudentProfile, profile => profile.posts)
    @JoinColumn({ name: 'authorId' })
    author!: StudentProfile;

    @Column({ type: 'text', nullable: true })
    caption?: string;

    @Column({
        type: 'enum',
        enum: PostType,
        default: PostType.TEXT
    })
    type!: PostType;

    @Column({ type: 'json', nullable: true })
    imageUrls?: string[];

    @Column({ type: 'varchar', length: 500, nullable: true })
    videoUrl?: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    youtubeVideoId?: string;

    @Column({ type: 'int', default: 0 })
    likesCount!: number;

    @Column({ type: 'int', default: 0 })
    commentsCount!: number;

    @Column({ type: 'tinyint', default: 1 })
    isActive!: number;

    @OneToMany(() => Like, like => like.post)
    likes!: Like[];

    @OneToMany(() => Comment, (comment: any) => comment.post)
    comments!: any[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
