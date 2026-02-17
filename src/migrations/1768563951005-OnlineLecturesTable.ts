import { MigrationInterface, QueryRunner } from "typeorm";

export class OnlineLecturesTable1768563951005 implements MigrationInterface {
    name = 'OnlineLecturesTable1768563951005'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`online_lectures\` (\`id\` char(36) NOT NULL, \`lectureId\` char(36) NOT NULL, \`expired\` tinyint NOT NULL DEFAULT 0, \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`online_lectures\` ADD CONSTRAINT \`FK_921c6f475c3b31db2f684357bda\` FOREIGN KEY (\`lectureId\`) REFERENCES \`lectures\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`online_lectures\` DROP FOREIGN KEY \`FK_921c6f475c3b31db2f684357bda\``);
        await queryRunner.query(`DROP TABLE \`online_lectures\``);
    }

}
