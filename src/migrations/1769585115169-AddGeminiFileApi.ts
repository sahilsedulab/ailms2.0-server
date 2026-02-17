import { MigrationInterface, QueryRunner } from "typeorm";

export class AddGeminiFileApi1769585115169 implements MigrationInterface {
    name = 'AddGeminiFileApi1769585115169'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` ADD \`geminiFileUri\` varchar(500) NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` ADD \`geminiFileName\` varchar(500) NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` ADD \`geminiFileMimeType\` varchar(100) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` DROP COLUMN \`geminiFileMimeType\``);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` DROP COLUMN \`geminiFileName\``);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` DROP COLUMN \`geminiFileUri\``);
    }

}
