import { MigrationInterface, QueryRunner } from "typeorm";

export class AiQuizMigration1768834783589 implements MigrationInterface {
    name = 'AiQuizMigration1768834783589'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`quiz_turns\` (\`id\` varchar(36) NOT NULL, \`questionText\` text NOT NULL, \`options\` json NULL, \`correctAnswer\` text NOT NULL, \`aiAudioUrl\` text NULL, \`studentAudioUrl\` text NULL, \`transcribedText\` text NULL, \`isCorrect\` tinyint NOT NULL DEFAULT 0, \`tokensUsed\` int NOT NULL DEFAULT '0', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`sessionId\` varchar(36) NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`quiz_sessions\` (\`id\` varchar(36) NOT NULL, \`topic\` varchar(50) NOT NULL, \`totalScore\` int NOT NULL DEFAULT '0', \`maxScore\` int NOT NULL DEFAULT '0', \`totalTokensConsumed\` int NOT NULL DEFAULT '0', \`status\` enum ('IN_PROGRESS', 'COMPLETED', 'ABANDONED') NOT NULL DEFAULT 'IN_PROGRESS', \`startedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`completedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`studentProfileId\` varchar(36) NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`quiz_turns\` ADD CONSTRAINT \`FK_96505b87dae1859ba8248a26af2\` FOREIGN KEY (\`sessionId\`) REFERENCES \`quiz_sessions\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`quiz_sessions\` ADD CONSTRAINT \`FK_1970fc534784b73f52a9b9ed96e\` FOREIGN KEY (\`studentProfileId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`quiz_sessions\` DROP FOREIGN KEY \`FK_1970fc534784b73f52a9b9ed96e\``);
        await queryRunner.query(`ALTER TABLE \`quiz_turns\` DROP FOREIGN KEY \`FK_96505b87dae1859ba8248a26af2\``);
        await queryRunner.query(`DROP TABLE \`quiz_sessions\``);
        await queryRunner.query(`DROP TABLE \`quiz_turns\``);
    }

}
