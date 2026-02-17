import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdatedAttendanceTable1769579749184 implements MigrationInterface {
    name = 'UpdatedAttendanceTable1769579749184'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`attendances\` ADD \`facultyId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`notices\` CHANGE \`targetAudience\` \`targetAudience\` enum ('student', 'parent', 'both', 'everyone') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`attendances\` DROP FOREIGN KEY \`FK_615b414059091a9a8ea0355ae89\``);
        await queryRunner.query(`DROP INDEX \`IDX_bcc16e701e1b2c4f53e0ce05e7\` ON \`attendances\``);
        await queryRunner.query(`ALTER TABLE \`attendances\` DROP COLUMN \`studentId\``);
        await queryRunner.query(`ALTER TABLE \`attendances\` ADD \`studentId\` varchar(36) NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_e085f67a941617ff3dfc4351a5\` ON \`attendances\` (\`facultyId\`, \`lectureId\`)`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_bcc16e701e1b2c4f53e0ce05e7\` ON \`attendances\` (\`studentId\`, \`lectureId\`)`);
        await queryRunner.query(`ALTER TABLE \`attendances\` ADD CONSTRAINT \`FK_615b414059091a9a8ea0355ae89\` FOREIGN KEY (\`studentId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`attendances\` ADD CONSTRAINT \`FK_4efb493a8a971212059c64a366c\` FOREIGN KEY (\`facultyId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`attendances\` DROP FOREIGN KEY \`FK_4efb493a8a971212059c64a366c\``);
        await queryRunner.query(`ALTER TABLE \`attendances\` DROP FOREIGN KEY \`FK_615b414059091a9a8ea0355ae89\``);
        await queryRunner.query(`DROP INDEX \`IDX_bcc16e701e1b2c4f53e0ce05e7\` ON \`attendances\``);
        await queryRunner.query(`DROP INDEX \`IDX_e085f67a941617ff3dfc4351a5\` ON \`attendances\``);
        await queryRunner.query(`ALTER TABLE \`attendances\` DROP COLUMN \`studentId\``);
        await queryRunner.query(`ALTER TABLE \`attendances\` ADD \`studentId\` char(36) NOT NULL`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_bcc16e701e1b2c4f53e0ce05e7\` ON \`attendances\` (\`studentId\`, \`lectureId\`)`);
        await queryRunner.query(`ALTER TABLE \`attendances\` ADD CONSTRAINT \`FK_615b414059091a9a8ea0355ae89\` FOREIGN KEY (\`studentId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`notices\` CHANGE \`targetAudience\` \`targetAudience\` enum ('student', 'parent', 'both') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`attendances\` DROP COLUMN \`facultyId\``);
    }

}
