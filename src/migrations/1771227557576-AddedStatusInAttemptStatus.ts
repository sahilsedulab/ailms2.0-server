import { MigrationInterface, QueryRunner } from "typeorm";

export class AddedStatusInAttemptStatus1771227557576 implements MigrationInterface {
    name = 'AddedStatusInAttemptStatus1771227557576'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`status\` \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED', 'VIOLATEDRULES') NOT NULL DEFAULT 'SUBMITTED'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`status\` \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'SUBMITTED'`);
    }

}
