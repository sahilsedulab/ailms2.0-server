import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique, Index } from 'typeorm';
import { StudentProfile } from './StudentProfile';

@Entity('follows')
@Unique(['followerId', 'followingId']) // Ensures a user can only follow another user once
@Index(['followerId']) // Index for faster queries on follower
@Index(['followingId']) // Index for faster queries on following
export class Follow {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // Column to store the ID of the follower
    @Column({ type: 'varchar', length: 36 })
    followerId!: string;

    // The student profile who is doing the following
    @ManyToOne(() => StudentProfile, profile => profile.following, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'followerId' })
    follower!: StudentProfile;

    // Column to store the ID of the followed profile
    @Column({ type: 'varchar', length: 36 })
    followingId!: string;

    // The student profile who is being followed
    @ManyToOne(() => StudentProfile, profile => profile.followers, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'followingId' })
    following!: StudentProfile;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;
}
