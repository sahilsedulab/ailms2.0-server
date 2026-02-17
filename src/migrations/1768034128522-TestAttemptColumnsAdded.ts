import { MigrationInterface, QueryRunner } from "typeorm";

export class TestAttemptColumnsAdded1768034128522 implements MigrationInterface {
    name = 'TestAttemptColumnsAdded1768034128522'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` ADD \`division\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` ADD \`semester\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` ADD \`year\` int NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` DROP COLUMN \`year\``);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` DROP COLUMN \`semester\``);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` DROP COLUMN \`division\``);
    }

}
