import { MigrationInterface, QueryRunner } from "typeorm";

export class AiChallengeFeature1767614949584 implements MigrationInterface {
    name = 'AiChallengeFeature1767614949584'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`challenge_attempts\` (\`id\` varchar(36) NOT NULL, \`challengeId\` varchar(36) NOT NULL, \`studentId\` varchar(36) NOT NULL, \`score\` int NOT NULL, \`timeTaken\` int NOT NULL, \`completedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE INDEX \`IDX_b07071a9581575f8ccd971b556\` (\`challengeId\`, \`studentId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`challenges\` (\`id\` varchar(36) NOT NULL, \`challengerId\` varchar(36) NOT NULL, \`opponentId\` varchar(36) NOT NULL, \`subject\` varchar(100) NOT NULL, \`topic\` varchar(100) NOT NULL, \`status\` enum ('pending', 'in_progress', 'completed', 'expired', 'declined') NOT NULL DEFAULT 'pending', \`winnerId\` varchar(36) NULL, \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, \`completedAt\` timestamp NULL, INDEX \`IDX_ff1310b58bc384045b774944e5\` (\`challengerId\`, \`opponentId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`challenge_questions\` (\`id\` varchar(36) NOT NULL, \`challengeId\` varchar(36) NOT NULL, \`questionText\` text NOT NULL, \`options\` json NOT NULL, \`correctAnswer\` varchar(255) NOT NULL, \`explanation\` text NULL, \`orderIndex\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD \`challengeId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material', 'challenge_received', 'challenge_accepted', 'challenge_completed', 'challenge_won', 'challenge_lost', 'challenge_tied') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`challenge_attempts\` ADD CONSTRAINT \`FK_832f47f03f5c6b058e782771055\` FOREIGN KEY (\`challengeId\`) REFERENCES \`challenges\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`challenge_attempts\` ADD CONSTRAINT \`FK_7deeec189a509ecfaf230a80354\` FOREIGN KEY (\`studentId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`challenges\` ADD CONSTRAINT \`FK_8fc32daf7efa22b45c2c6133e0e\` FOREIGN KEY (\`challengerId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`challenges\` ADD CONSTRAINT \`FK_c71bcd9cbe5e16a52ae24ff5deb\` FOREIGN KEY (\`opponentId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`challenges\` ADD CONSTRAINT \`FK_12443da3ade006848715643f34e\` FOREIGN KEY (\`winnerId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`challenge_questions\` ADD CONSTRAINT \`FK_5340972a4ba629c1e8a40af2926\` FOREIGN KEY (\`challengeId\`) REFERENCES \`challenges\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD CONSTRAINT \`FK_1c18dbbd2413e0ad607dbd74a17\` FOREIGN KEY (\`challengeId\`) REFERENCES \`challenges\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`activities\` DROP FOREIGN KEY \`FK_1c18dbbd2413e0ad607dbd74a17\``);
        await queryRunner.query(`ALTER TABLE \`challenge_questions\` DROP FOREIGN KEY \`FK_5340972a4ba629c1e8a40af2926\``);
        await queryRunner.query(`ALTER TABLE \`challenges\` DROP FOREIGN KEY \`FK_12443da3ade006848715643f34e\``);
        await queryRunner.query(`ALTER TABLE \`challenges\` DROP FOREIGN KEY \`FK_c71bcd9cbe5e16a52ae24ff5deb\``);
        await queryRunner.query(`ALTER TABLE \`challenges\` DROP FOREIGN KEY \`FK_8fc32daf7efa22b45c2c6133e0e\``);
        await queryRunner.query(`ALTER TABLE \`challenge_attempts\` DROP FOREIGN KEY \`FK_7deeec189a509ecfaf230a80354\``);
        await queryRunner.query(`ALTER TABLE \`challenge_attempts\` DROP FOREIGN KEY \`FK_832f47f03f5c6b058e782771055\``);
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP COLUMN \`challengeId\``);
        await queryRunner.query(`DROP TABLE \`challenge_questions\``);
        await queryRunner.query(`DROP INDEX \`IDX_ff1310b58bc384045b774944e5\` ON \`challenges\``);
        await queryRunner.query(`DROP TABLE \`challenges\``);
        await queryRunner.query(`DROP INDEX \`IDX_b07071a9581575f8ccd971b556\` ON \`challenge_attempts\``);
        await queryRunner.query(`DROP TABLE \`challenge_attempts\``);
    }

}
