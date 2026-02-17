import { MigrationInterface, QueryRunner } from "typeorm";

export class AiStudyPlan1767856934893 implements MigrationInterface {
    name = 'AiStudyPlan1767856934893'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`study_plans\` (\`id\` varchar(36) NOT NULL, \`userId\` varchar(36) NOT NULL, \`departmentId\` varchar(36) NOT NULL, \`departmentName\` varchar(255) NOT NULL, \`year\` int NOT NULL, \`semester\` varchar(20) NOT NULL, \`planName\` varchar(255) NOT NULL, \`description\` text NULL, \`difficulty\` enum ('easy', 'moderate', 'intensive') NOT NULL DEFAULT 'moderate', \`startDate\` date NOT NULL, \`endDate\` date NOT NULL, \`totalWeeks\` int NOT NULL DEFAULT '0', \`subjects\` json NOT NULL, \`dailySchedule\` json NOT NULL, \`weeklyGoals\` json NOT NULL, \`studyTips\` json NULL, \`examPreparationStrategy\` json NULL, \`completedWeeks\` int NOT NULL DEFAULT '0', \`overallProgress\` decimal(5,2) NOT NULL DEFAULT '0.00', \`status\` enum ('active', 'completed', 'archived') NOT NULL DEFAULT 'active', \`generatedBy\` varchar(50) NOT NULL DEFAULT 'ollama', \`aiModel\` varchar(100) NULL, \`generationTimeMs\` int NULL, \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, INDEX \`IDX_899231f90d5a713450a6d3a5ea\` (\`createdAt\`), INDEX \`IDX_ebae0daf57a7f940e7c3008d2a\` (\`userId\`, \`status\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`study_plans\` ADD CONSTRAINT \`FK_36ed825678c6749c78d090de5f9\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`study_plans\` DROP FOREIGN KEY \`FK_36ed825678c6749c78d090de5f9\``);
        await queryRunner.query(`DROP INDEX \`IDX_ebae0daf57a7f940e7c3008d2a\` ON \`study_plans\``);
        await queryRunner.query(`DROP INDEX \`IDX_899231f90d5a713450a6d3a5ea\` ON \`study_plans\``);
        await queryRunner.query(`DROP TABLE \`study_plans\``);
    }

}
