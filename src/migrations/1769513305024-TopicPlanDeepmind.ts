import { MigrationInterface, QueryRunner } from "typeorm";

export class TopicPlanDeepmind1769513305024 implements MigrationInterface {
    name = 'TopicPlanDeepmind1769513305024'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`topic_tasks\` (\`id\` varchar(36) NOT NULL, \`topicPlanId\` varchar(36) NOT NULL, \`taskDescription\` text NOT NULL, \`topicName\` varchar(100) NULL, \`scheduledDate\` timestamp NOT NULL, \`isCompleted\` tinyint NOT NULL DEFAULT 0, \`completedAt\` timestamp NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`topic_plans\` (\`id\` varchar(36) NOT NULL, \`userId\` varchar(36) NOT NULL, \`goalTitle\` varchar(255) NOT NULL, \`planType\` enum ('weekly', 'monthly') NOT NULL, \`dailyStudyHours\` int NOT NULL, \`expectedGrade\` varchar(100) NOT NULL, \`confidenceLevel\` int NOT NULL, \`rawAiResponse\` json NULL, \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`chat_histories\` (\`id\` varchar(36) NOT NULL, \`userId\` varchar(36) NOT NULL, \`title\` varchar(255) NOT NULL, \`messages\` json NOT NULL, \`chatType\` enum ('topic_plan', 'general') NOT NULL DEFAULT 'topic_plan', \`isArchived\` tinyint NOT NULL DEFAULT 0, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`lastUpdated\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`notices\` CHANGE \`targetAudience\` \`targetAudience\` enum ('student', 'parent', 'both', 'everyone') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`topic_tasks\` ADD CONSTRAINT \`FK_6e2e3bac3ffb0a27c8b122a4eff\` FOREIGN KEY (\`topicPlanId\`) REFERENCES \`topic_plans\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`topic_plans\` ADD CONSTRAINT \`FK_44924531eeb33510e7219d5c246\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`chat_histories\` ADD CONSTRAINT \`FK_3a11152a7424fdb27d2d76b85f2\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`chat_histories\` DROP FOREIGN KEY \`FK_3a11152a7424fdb27d2d76b85f2\``);
        await queryRunner.query(`ALTER TABLE \`topic_plans\` DROP FOREIGN KEY \`FK_44924531eeb33510e7219d5c246\``);
        await queryRunner.query(`ALTER TABLE \`topic_tasks\` DROP FOREIGN KEY \`FK_6e2e3bac3ffb0a27c8b122a4eff\``);
        await queryRunner.query(`ALTER TABLE \`notices\` CHANGE \`targetAudience\` \`targetAudience\` enum ('student', 'parent', 'both') NOT NULL`);
        await queryRunner.query(`DROP TABLE \`chat_histories\``);
        await queryRunner.query(`DROP TABLE \`topic_plans\``);
        await queryRunner.query(`DROP TABLE \`topic_tasks\``);
    }

}
