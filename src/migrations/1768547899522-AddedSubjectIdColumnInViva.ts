import { MigrationInterface, QueryRunner } from "typeorm";

export class AddedSubjectIdColumnInViva1768547899522 implements MigrationInterface {
    name = 'AddedSubjectIdColumnInViva1768547899522'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`viva\` ADD \`subjectId\` varchar(255) NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`status\` \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'SUBMITTED'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`status\` \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'IN_PROGRESS'`);
        await queryRunner.query(`ALTER TABLE \`viva\` DROP COLUMN \`subjectId\``);
    }

}
