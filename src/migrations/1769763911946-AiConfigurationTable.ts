import { MigrationInterface, QueryRunner } from "typeorm";

export class AiConfigurationTable1769763911946 implements MigrationInterface {
    name = 'AiConfigurationTable1769763911946'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`ai_configurations\` (\`id\` int NOT NULL AUTO_INCREMENT, \`primaryProvider\` enum ('OLLAMA', 'GEMINI') NOT NULL DEFAULT 'GEMINI', \`ollamaModels\` json NOT NULL, \`geminiModels\` json NOT NULL, \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`ai_token_usage\` MODIFY COLUMN \`tokens_used\` bigint NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ai_token_usage\` MODIFY COLUMN \`tokens_used\` int NOT NULL`);
        await queryRunner.query(`DROP TABLE \`ai_configurations\``);
    }

}