import { MigrationInterface, QueryRunner } from "typeorm";

export class AITokenUsageTable1769667879707 implements MigrationInterface {
    name = 'AITokenUsageTable1769667879707'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`ai_token_usage\` (\`id\` int NOT NULL AUTO_INCREMENT, \`user_id\` varchar(255) NOT NULL, \`user_type\` enum ('STUDENT', 'FACULTY') NOT NULL, \`feature\` varchar(255) NOT NULL, \`tokens_used\` int NOT NULL, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE \`ai_token_usage\``);
    }

}
