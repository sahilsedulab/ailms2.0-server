import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDeclineChallengeinActivity1767616074599 implements MigrationInterface {
    name = 'AddDeclineChallengeinActivity1767616074599'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material', 'challenge_received', 'challenge_accepted', 'challenge_completed', 'challenge_won', 'challenge_lost', 'challenge_tied', 'challenge_declined') NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material', 'challenge_received', 'challenge_accepted', 'challenge_completed', 'challenge_won', 'challenge_lost', 'challenge_tied') NOT NULL`);
    }

}
