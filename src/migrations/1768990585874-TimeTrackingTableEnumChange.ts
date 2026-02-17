import { MigrationInterface, QueryRunner } from "typeorm";

export class TimeTrackingTableEnumChange1768990585874 implements MigrationInterface {
    name = 'TimeTrackingTableEnumChange1768990585874'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\``);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` CHANGE \`feature\` \`feature\` enum ('AI_LEARNING_HUB', 'AI_STUDY_PLANNER', 'AI_CHALLENGE_ARENA', 'ASSIGNMENT', 'STUDY_MATERIAL', 'VIDEOS', 'BRAINWAVE_ENTERTAINMENT', 'POSTS_FEED', 'MY_COURSES', 'ATTENDANCE', 'GRADES', 'SCHEDULE', 'MY_TESTS', 'MY_PARENTS', 'DASHBOARD') NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\` (\`user_id\`, \`feature\`, \`trackedDate\`)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\``);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` CHANGE \`feature\` \`feature\` enum ('AI_LEARNING_HUB', 'AI_STUDY_PLANNER', 'AI_CHALLENGE_ARENA', 'ASSIGNMENT', 'STUDY_MATERIAL', 'VIDEOS', 'BRAINWAVE_ENTERTAINMENT') NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\` (\`user_id\`, \`feature\`, \`trackedDate\`)`);
    }

}
