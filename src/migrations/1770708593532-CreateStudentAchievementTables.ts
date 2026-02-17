import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateStudentAchievementTables1770708593532 implements MigrationInterface {
    name = 'CreateStudentAchievementTables1770708593532'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`achievements\` (\`id\` int NOT NULL AUTO_INCREMENT, \`title\` varchar(255) NOT NULL, \`description\` text NOT NULL, \`icon\` varchar(255) NULL, \`trigger_type\` enum ('POST_CREATED', 'POST_LIKE_RECEIVED', 'POST_COMMENT_RECEIVED', 'STORY_CREATED', 'STORY_VIEW_RECEIVED', 'STORY_LIKE_RECEIVED', 'CHALLENGE_CREATED', 'CHALLENGE_ACCEPTED', 'CHALLENGE_WON', 'GAME_CREATED', 'GAME_COMPLETED', 'CHAPTER_COMPLETED', 'BOSS_DEFEATED') NOT NULL, \`condition_type\` enum ('COUNT', 'FIRST_TIME') NOT NULL, \`condition_value\` int NOT NULL COMMENT 'The target value for the condition (e.g., count, streak length, accuracy percentage)', \`meta\` json NULL COMMENT 'Additional metadata for filtering and conditions (topic, difficulty, etc.)', \`is_active\` tinyint NOT NULL COMMENT 'Whether this achievement is currently active and can be earned' DEFAULT 1, \`points\` int NOT NULL COMMENT 'Points awarded when this achievement is earned' DEFAULT '10', \`rarity\` varchar(50) NOT NULL COMMENT 'Achievement rarity: common, rare, epic, legendary' DEFAULT 'common', \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`user_achievements\` (\`id\` int NOT NULL AUTO_INCREMENT, \`user_id\` varchar(255) NOT NULL COMMENT 'Keycloak user ID', \`achievement_id\` int NOT NULL, \`earnedData\` json NULL COMMENT 'Additional data about how the achievement was earned (score, accuracy, etc.)', \`earned_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_36b4a912357ad1342b735d4d4c\` (\`achievement_id\`), INDEX \`IDX_c755e3741cd46fc5ae3ef06592\` (\`user_id\`), UNIQUE INDEX \`IDX_a103993b75768d942744e4b3b4\` (\`user_id\`, \`achievement_id\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`user_achievements\` ADD CONSTRAINT \`FK_36b4a912357ad1342b735d4d4c8\` FOREIGN KEY (\`achievement_id\`) REFERENCES \`achievements\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`user_achievements\` DROP FOREIGN KEY \`FK_36b4a912357ad1342b735d4d4c8\``);
        await queryRunner.query(`DROP INDEX \`IDX_a103993b75768d942744e4b3b4\` ON \`user_achievements\``);
        await queryRunner.query(`DROP INDEX \`IDX_c755e3741cd46fc5ae3ef06592\` ON \`user_achievements\``);
        await queryRunner.query(`DROP INDEX \`IDX_36b4a912357ad1342b735d4d4c\` ON \`user_achievements\``);
        await queryRunner.query(`DROP TABLE \`user_achievements\``);
        await queryRunner.query(`DROP TABLE \`achievements\``);
    }

}
