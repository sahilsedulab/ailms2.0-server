import { MigrationInterface, QueryRunner } from "typeorm";

export class ObtainMarksRemovedFromStudentAnswers1767959810341 implements MigrationInterface {
    name = 'ObtainMarksRemovedFromStudentAnswers1767959810341'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_answers\` DROP COLUMN \`obtainedMarks\``);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_answers\` ADD \`obtainedMarks\` int NOT NULL DEFAULT '0'`);
    }

}
