import { MigrationInterface, QueryRunner } from "typeorm";

export class TestAttemptColumnsTotalMarks1768213983581 implements MigrationInterface {
    name = 'TestAttemptColumnsTotalMarks1768213983581'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`totalMarks\` \`totalMarks\` int NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`totalMarks\` \`totalMarks\` int NOT NULL DEFAULT '0'`);
    }

}
