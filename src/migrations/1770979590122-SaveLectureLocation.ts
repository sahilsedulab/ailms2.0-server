import { MigrationInterface, QueryRunner } from "typeorm";

export class SaveLectureLocation1770979590122 implements MigrationInterface {
    name = 'SaveLectureLocation1770979590122'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`lectures\` ADD \`location\` varchar(100) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`lectures\` DROP COLUMN \`location\``);
    }

}
