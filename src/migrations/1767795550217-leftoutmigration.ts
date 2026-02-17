import { MigrationInterface, QueryRunner } from "typeorm";

export class Leftoutmigration1767795550217 implements MigrationInterface {
    name = 'Leftoutmigration1767795550217'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`questions\` (\`id\` varchar(36) NOT NULL, \`question\` text NOT NULL, \`testId\` varchar(255) NOT NULL, \`options\` text NULL, \`correctAnswers\` text NULL, \`marks\` int NOT NULL, \`type\` enum ('TEXT', 'MCQ', 'CHECKBOX') NOT NULL, \`createdBy\` varchar(255) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`tests\` (\`id\` varchar(36) NOT NULL, \`testname\` text NOT NULL, \`division\` varchar(255) NOT NULL, \`semester\` varchar(255) NOT NULL, \`year\` int NULL, \`subjectId\` varchar(255) NOT NULL, \`createdBy\` varchar(255) NOT NULL, \`test_duration\` int NOT NULL, \`time\` time NOT NULL, \`date\` date NOT NULL, \`status\` enum ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`questions\` ADD CONSTRAINT \`FK_94296641072b0f034d14e272cc6\` FOREIGN KEY (\`testId\`) REFERENCES \`tests\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`questions\` ADD CONSTRAINT \`FK_843a6100d9a1b67a6c1f98601f3\` FOREIGN KEY (\`createdBy\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`tests\` ADD CONSTRAINT \`FK_910215de6563cf9f350eeb60a1d\` FOREIGN KEY (\`subjectId\`) REFERENCES \`subjects\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`tests\` ADD CONSTRAINT \`FK_024b831a5361db498d5abe1be80\` FOREIGN KEY (\`createdBy\`) REFERENCES \`users\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`tests\` DROP FOREIGN KEY \`FK_024b831a5361db498d5abe1be80\``);
        await queryRunner.query(`ALTER TABLE \`tests\` DROP FOREIGN KEY \`FK_910215de6563cf9f350eeb60a1d\``);
        await queryRunner.query(`ALTER TABLE \`questions\` DROP FOREIGN KEY \`FK_843a6100d9a1b67a6c1f98601f3\``);
        await queryRunner.query(`ALTER TABLE \`questions\` DROP FOREIGN KEY \`FK_94296641072b0f034d14e272cc6\``);
        await queryRunner.query(`DROP TABLE \`tests\``);
        await queryRunner.query(`DROP TABLE \`questions\``);
    }

}
