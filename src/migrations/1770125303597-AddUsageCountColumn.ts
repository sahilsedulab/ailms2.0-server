import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUsageCountColumn1770125303597 implements MigrationInterface {
    name = 'AddUsageCountColumn1770125303597'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ai_token_usage\` ADD \`usage_count\` int NOT NULL DEFAULT '1'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ai_token_usage\` DROP COLUMN \`usage_count\``);
    }

}
