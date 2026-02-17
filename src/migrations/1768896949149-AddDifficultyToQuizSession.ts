import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDifficultyToQuizSession1768896949149 implements MigrationInterface {
    name = 'AddDifficultyToQuizSession1768896949149'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`quiz_sessions\` ADD \`difficulty\` varchar(20) NOT NULL DEFAULT 'medium'`);
        await queryRunner.query(`DROP INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\``);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` CHANGE \`feature\` \`feature\` enum ('AI_LEARNING_HUB', 'AI_STUDY_PLANNER', 'AI_CHALLENGE_ARENA', 'ASSIGNMENT', 'STUDY_MATERIAL', 'VIDEOS', 'BRAINWAVE_ENTERTAINMENT') NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\` (\`user_id\`, \`feature\`, \`trackedDate\`)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\``);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` CHANGE \`feature\` \`feature\` enum ('AI_LEARNING_HUB', 'AI_STUDY_PLANNER', 'AI_CHALLENGE_ARENA', 'ASSIGNMENT', 'STUDY_MATERIAL', 'VIDEOS', 'BRAINWAVE_ENTERTAINMENT') NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\` (\`user_id\`, \`feature\`, \`trackedDate\`)`);
        await queryRunner.query(`ALTER TABLE \`quiz_sessions\` DROP COLUMN \`difficulty\``);
    }

}
