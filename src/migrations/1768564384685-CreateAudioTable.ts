import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAudioTable1768564384685 implements MigrationInterface {
    name = 'CreateAudioTable1768564384685'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`audio_files\` (\`id\` int NOT NULL AUTO_INCREMENT, \`title\` varchar(255) NOT NULL, \`description\` text NOT NULL, \`frequency\` int NOT NULL, \`audioPath\` varchar(500) NOT NULL, \`imagePath\` varchar(500) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`status\` \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'SUBMITTED'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`test_attempts\` CHANGE \`status\` \`status\` enum ('IN_PROGRESS', 'SUBMITTED', 'EVALUATED') NOT NULL DEFAULT 'IN_PROGRESS'`);
        await queryRunner.query(`DROP TABLE \`audio_files\``);
    }

}
