import { MigrationInterface, QueryRunner } from "typeorm";

export class AddNewActivity1770731282791 implements MigrationInterface {
    name = 'AddNewActivity1770731282791'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`activities\` DROP FOREIGN KEY \`FK_6d64140609adc1f8c5e6d2e7b3f\``);
        await queryRunner.query(`DROP INDEX \`FK_6d64140609adc1f8c5e6d2e7b3f\` ON \`activities\``);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD \`actorType\` enum ('student', 'user') NOT NULL DEFAULT 'student'`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD \`noticeId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD \`testId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD \`parentLinkId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material', 'challenge_received', 'challenge_accepted', 'challenge_completed', 'challenge_won', 'challenge_lost', 'challenge_tied', 'challenge_declined', 'new_department_notice', 'new_test', 'parent_approval_request') NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material', 'challenge_received', 'challenge_accepted', 'challenge_completed', 'challenge_won', 'challenge_lost', 'challenge_tied', 'challenge_declined') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP COLUMN \`parentLinkId\``);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP COLUMN \`testId\``);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP COLUMN \`noticeId\``);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP COLUMN \`actorType\``);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD CONSTRAINT \`FK_6d64140609adc1f8c5e6d2e7b3f\` FOREIGN KEY (\`actorId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
