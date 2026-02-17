import { MigrationInterface, QueryRunner } from "typeorm";

export class StudentAnswerAndTestAttempt1767957440057 implements MigrationInterface {
    name = 'StudentAnswerAndTestAttempt1767957440057'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`test_attempts\` (\`id\` varchar(36) NOT NULL, \`studentId\` varchar(255) NOT NULL, \`testId\` varchar(255) NOT NULL, \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'IN_PROGRESS', \`totalMarks\` int NOT NULL DEFAULT '0', \`submittedAt\` timestamp NULL, \`startedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`student_answers\` (\`id\` varchar(36) NOT NULL, \`studentId\` varchar(255) NOT NULL, \`attemptId\` varchar(255) NOT NULL, \`questionId\` varchar(255) NOT NULL, \`answer\` text NULL, \`obtainedMarks\` int NOT NULL DEFAULT '0', \`answeredAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` ADD CONSTRAINT \`FK_c3658122b5da6273df05a965891\` FOREIGN KEY (\`studentId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` ADD CONSTRAINT \`FK_117d71338d1aad502bf5927b1e6\` FOREIGN KEY (\`testId\`) REFERENCES \`tests\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`student_answers\` ADD CONSTRAINT \`FK_f6341cc688c8086ef66c5c6293d\` FOREIGN KEY (\`studentId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`student_answers\` ADD CONSTRAINT \`FK_1cfdefdf86b87540365ff5ae2a5\` FOREIGN KEY (\`attemptId\`) REFERENCES \`test_attempts\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`student_answers\` ADD CONSTRAINT \`FK_ddc3986d2a233f54cc215067913\` FOREIGN KEY (\`questionId\`) REFERENCES \`questions\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_answers\` DROP FOREIGN KEY \`FK_ddc3986d2a233f54cc215067913\``);
        await queryRunner.query(`ALTER TABLE \`student_answers\` DROP FOREIGN KEY \`FK_1cfdefdf86b87540365ff5ae2a5\``);
        await queryRunner.query(`ALTER TABLE \`student_answers\` DROP FOREIGN KEY \`FK_f6341cc688c8086ef66c5c6293d\``);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` DROP FOREIGN KEY \`FK_117d71338d1aad502bf5927b1e6\``);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` DROP FOREIGN KEY \`FK_c3658122b5da6273df05a965891\``);
        await queryRunner.query(`DROP TABLE \`student_answers\``);
        await queryRunner.query(`DROP TABLE \`test_attempts\``);
    }

}
