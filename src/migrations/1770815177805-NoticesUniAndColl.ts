import { MigrationInterface, QueryRunner } from "typeorm";

export class NoticesUniAndColl1770815177805 implements MigrationInterface {
    name = 'NoticesUniAndColl1770815177805'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`notices\` ADD \`universityId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`notices\` ADD \`collegeId\` varchar(36) NULL`);
        await queryRunner.query(`CREATE INDEX \`IDX_9524947db04e7fe7689ce0b516\` ON \`notices\` (\`universityId\`)`);
        await queryRunner.query(`CREATE INDEX \`IDX_c95ae19883a8a705b712c973a4\` ON \`notices\` (\`collegeId\`)`);
        await queryRunner.query(`ALTER TABLE \`notices\` ADD CONSTRAINT \`FK_9524947db04e7fe7689ce0b5166\` FOREIGN KEY (\`universityId\`) REFERENCES \`universities\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`notices\` ADD CONSTRAINT \`FK_c95ae19883a8a705b712c973a49\` FOREIGN KEY (\`collegeId\`) REFERENCES \`colleges\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`notices\` DROP FOREIGN KEY \`FK_c95ae19883a8a705b712c973a49\``);
        await queryRunner.query(`ALTER TABLE \`notices\` DROP FOREIGN KEY \`FK_9524947db04e7fe7689ce0b5166\``);
        await queryRunner.query(`DROP INDEX \`IDX_c95ae19883a8a705b712c973a4\` ON \`notices\``);
        await queryRunner.query(`DROP INDEX \`IDX_9524947db04e7fe7689ce0b516\` ON \`notices\``);
        await queryRunner.query(`ALTER TABLE \`notices\` DROP COLUMN \`collegeId\``);
        await queryRunner.query(`ALTER TABLE \`notices\` DROP COLUMN \`universityId\``);
    }

}
