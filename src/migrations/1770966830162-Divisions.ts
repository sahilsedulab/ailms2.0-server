import { MigrationInterface, QueryRunner } from "typeorm";

export class Divisions1770966830162 implements MigrationInterface {
    name = 'Divisions1770966830162'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`subjects\` ADD \`division\` varchar(255) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`subjects\` DROP COLUMN \`division\``);
    }

}
