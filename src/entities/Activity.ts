import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
import { StudentProfile } from './StudentProfile';
import { Post } from './Post';
import { Comment } from './Comment';
import { StudyMaterial } from './StudyMaterial';
import { Challenge } from './Challenge';

export enum ActivityType {
    LIKE = 'like',                          // Someone liked your post
    COMMENT = 'comment',                    // Someone commented on your post
    REPLY = 'reply',                        // Someone replied to your comment
    NEW_POST = 'new_post',                  // Someone you follow created a post
    MUTUAL_LIKE = 'mutual_like',            // Mutual following liked a post
    MUTUAL_COMMENT = 'mutual_comment',      // Mutual following commented on a post
    MUTUAL_REPLY = 'mutual_reply',          // Mutual following replied to a comment
    NEW_FOLLOWER = 'new_follower',          // Someone followed me
    COMMENT_LIKE = 'comment_like',          // Someone liked your comment
    REPLY_LIKE = 'reply_like',              // Someone liked your reply
    MUTUAL_COMMENT_LIKE = 'mutual_comment_like', // Mutual following liked a comment
    MUTUAL_REPLY_LIKE = 'mutual_reply_like',     // Mutual following liked a reply
    STORY_LIKE = 'story_like',              // Someone liked your story
    MUTUAL_STORY_LIKE = 'mutual_story_like', // Mutual following liked a story
    NEW_STUDY_MATERIAL = 'new_study_material', // HOD or faculty uploaded new study material 
    CHALLENGE_RECEIVED = 'challenge_received',   // User A challenged User B
    CHALLENGE_ACCEPTED = 'challenge_accepted',   // User B accepted
    CHALLENGE_COMPLETED = 'challenge_completed', // Both finished, results ready
    CHALLENGE_WON = 'challenge_won',             // You won
    CHALLENGE_LOST = 'challenge_lost',           // You lost
    CHALLENGE_TIED = 'challenge_tied',           // Draw
    CHALLENGE_DECLINED = 'challenge_declined',   // Challenge was declined
    NEW_DEPARTMENT_NOTICE = 'new_department_notice', // New department notice added for students
    NEW_TEST = 'new_test',                       // New test created for students
    PARENT_APPROVAL_REQUEST = 'parent_approval_request' // Parent approval request for student
}

export enum ActorType {
    STUDENT = 'student',    // Actor is a student (actorId references student_profiles)
    USER = 'user'          // Actor is a non-student user (actorId references users)
}

@Entity('activities')
@Index(['recipientId', 'createdAt']) // For efficient querying of user's activities
@Index(['createdAt']) // For auto-deletion queries
export class Activity {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // The user who will receive this notification (always a student profile)
    @Column({ type: 'varchar', length: 36 })
    recipientId!: string;

    @ManyToOne(() => StudentProfile, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'recipientId' })
    recipient!: StudentProfile;

    // The user who performed the action (can be student profile ID or user ID)
    @Column({ type: 'varchar', length: 36 })
    actorId!: string;

    // Type of actor (determines what table actorId references)
    @Column({
        type: 'enum',
        enum: ActorType,
        default: ActorType.STUDENT
    })
    actorType!: ActorType;

    // Note: No direct relations for actor - handled in application logic based on actorType
    // When actorType = 'student': actorId references student_profiles.id
    // When actorType = 'user': actorId references users.id

    // Type of activity
    @Column({
        type: 'enum',
        enum: ActivityType
    })
    type!: ActivityType;

    // Related post (if applicable)
    @Column({ type: 'varchar', length: 36, nullable: true })
    postId?: string;

    @ManyToOne(() => Post, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'postId' })
    post?: Post;

    // Related comment (if applicable)
    @Column({ type: 'varchar', length: 36, nullable: true })
    commentId?: string;

    @ManyToOne(() => Comment, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'commentId' })
    comment?: Comment;

    // Related reply (if applicable)
    @Column({ type: 'varchar', length: 36, nullable: true })
    replyId?: string;

    @ManyToOne(() => require('./Reply').Reply, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'replyId' })
    reply?: any;

    // Related story (if applicable)
    @Column({ type: 'varchar', length: 36, nullable: true })
    storyId?: string;

    @ManyToOne(() => require('./Story').Story, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'storyId' })
    story?: any;

    // For mutual following activities - the secondary actor
    @Column({ type: 'varchar', length: 36, nullable: true })
    secondaryActorId?: string;

    @ManyToOne(() => StudentProfile, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'secondaryActorId' })
    secondaryActor?: StudentProfile;

    @Column({ type: 'varchar', length: 36, nullable: true })
    studyMaterialId?: string;

    @ManyToOne(() => StudyMaterial, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'studyMaterialId' })
    studyMaterial?: StudyMaterial;

    // Reference to challenge , that user can directly click on activity and go to challenge
    @Column({ type: 'varchar', length: 36, nullable: true })
    challengeId?: string;

    @ManyToOne(() => Challenge, { onDelete: 'CASCADE', nullable: true })
    @JoinColumn({ name: 'challengeId' })
    challenge?: Challenge;

    // Reference to notice for department notice activities
    @Column({ type: 'varchar', length: 36, nullable: true })
    noticeId?: string;

    // Reference to test for test creation activities
    @Column({ type: 'varchar', length: 36, nullable: true })
    testId?: string;

    // Reference to parent-child link for parent approval activities
    @Column({ type: 'varchar', length: 36, nullable: true })
    parentLinkId?: string;

    // Whether the recipient has read this activity
    @Column({ type: 'tinyint', default: 0 })
    isRead!: number;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;
}
