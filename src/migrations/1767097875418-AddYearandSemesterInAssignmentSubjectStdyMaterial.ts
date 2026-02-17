import { MigrationInterface, QueryRunner } from "typeorm";

export class AddYearandSemesterInAssignmentSubjectStdyMaterial1767097875418 implements MigrationInterface {
    name = 'AddYearandSemesterInAssignmentSubjectStdyMaterial1767097875418'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`subjects\` ADD \`year\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`subjects\` ADD \`semester\` varchar(20) NULL`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`departmentId\` varchar(36) NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`year\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`semester\` varchar(20) NULL`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD \`departmentId\` varchar(36) NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD \`year\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD \`semester\` varchar(20) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP COLUMN \`semester\``);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP COLUMN \`year\``);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP COLUMN \`departmentId\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`semester\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`year\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`departmentId\``);
        await queryRunner.query(`ALTER TABLE \`subjects\` DROP COLUMN \`semester\``);
        await queryRunner.query(`ALTER TABLE \`subjects\` DROP COLUMN \`year\``);
    }

}
