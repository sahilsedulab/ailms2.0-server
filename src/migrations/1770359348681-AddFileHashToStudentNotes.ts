import { MigrationInterface, QueryRunner } from "typeorm";

export class AddFileHashToStudentNotes1770359348681 implements MigrationInterface {
    name = 'AddFileHashToStudentNotes1770359348681'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_notes\` ADD \`file_hash\` varchar(64) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_notes\` DROP COLUMN \`file_hash\``);
    }

}
