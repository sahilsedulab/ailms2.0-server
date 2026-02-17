import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUniversityCollegeNamesToUser1768981915174 implements MigrationInterface {
    name = 'AddUniversityCollegeNamesToUser1768981915174'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Add the new columns
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`universityName\` varchar(255) NULL`);
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`collegeName\` varchar(255) NULL`);

        // 2. Backfill university names for existing users
        await queryRunner.query(`
            UPDATE \`users\` u
            INNER JOIN \`universities\` uni ON u.universityId = uni.id
            SET u.universityName = uni.name
            WHERE u.universityId IS NOT NULL
        `);

        // 3. Backfill college names for existing users
        await queryRunner.query(`
            UPDATE \`users\` u
            INNER JOIN \`colleges\` c ON u.collegeId = c.id
            SET u.collegeName = c.name
            WHERE u.collegeId IS NOT NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`collegeName\``);
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`universityName\``);
    }

}
