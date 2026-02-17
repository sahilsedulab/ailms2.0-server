import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn, OneToMany } from 'typeorm';
import { User } from './User';
import { Post } from './Post';
import { Follow } from './Follow';
import { Story } from './Story';
import { QuizSession } from './QuizSession';
import { TournamentParticipant } from './TournamentParticipant';

@Entity('student_profiles')
export class StudentProfile {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36, unique: true })
    userId!: string;

    @OneToOne(() => User)
    @JoinColumn({ name: 'userId' })
    user!: User;

    @OneToMany(() => Story, story => story.studentProfile)
    stories!: Story[];

    @Column({ type: 'varchar', length: 100, unique: true, nullable: true })
    username?: string;

    @Column({ type: 'text', nullable: true })
    bio?: string;

    @Column({ type: 'varchar', length: 500, nullable: true })
    profilePicture?: string;

    @Column({ type: 'varchar', length: 500, nullable: true })
    coverPhoto?: string;

    @Column({ type: 'date', nullable: true })
    dateOfBirth?: Date;

    @Column({ type: 'varchar', length: 20, nullable: true })
    gender?: string;

    @Column({ type: 'text', nullable: true })
    address?: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    city?: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    state?: string;

    @Column({ type: 'varchar', length: 100, nullable: true })
    country?: string;

    @Column({ type: 'varchar', length: 20, nullable: true })
    zipCode?: string;

    @Column({ type: 'varchar', length: 50, nullable: true })
    enrollmentNumber?: string;

    @Column({ type: 'varchar', length: 20, nullable: true })
    batch?: string;

    @Column({ type: 'varchar', length: 10, nullable: true })
    section?: string;

    @Column({ type: 'json', nullable: true })
    interests?: string[];

    @Column({ type: 'json', nullable: true })
    skills?: string[];

    @Column({ type: 'json', nullable: true })
    socialLinks?: {
        linkedin?: string;
        github?: string;
        twitter?: string;
        instagram?: string;
        facebook?: string;
    };

    @Column({ type: 'tinyint', default: 1 })
    isProfilePublic!: number;

    @OneToMany(() => Post, post => post.author)
    posts!: Post[];

    //Profiles that follow this profile(Followers)
    @OneToMany(() => Follow, follow => follow.following)
    followers!: Follow[];

    //Profiles that this profile follows(Following)
    @OneToMany(() => Follow, follow => follow.follower)
    following!: Follow[];

    //Quizzes given by this particular student
    @OneToMany(() => QuizSession, session => session.studentProfile)
    quizSessions!: QuizSession[];

    @OneToMany(() => TournamentParticipant , tournaments => tournaments.studentProfile)
    tournaments! : TournamentParticipant[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
