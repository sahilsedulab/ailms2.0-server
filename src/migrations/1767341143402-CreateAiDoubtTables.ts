import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateAiDoubtTables1767341143402 implements MigrationInterface {
    name = 'CreateAiDoubtTables1767341143402'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`ai_doubt_documents\` (\`id\` varchar(36) NOT NULL, \`filename\` varchar(255) NOT NULL, \`originalName\` varchar(255) NOT NULL, \`text\` longtext NOT NULL, \`userId\` varchar(36) NOT NULL, \`processed\` tinyint NOT NULL DEFAULT '0', \`uploadedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`ai_doubt_contents\` (\`id\` varchar(36) NOT NULL, \`documentId\` varchar(36) NOT NULL, \`mindMap\` json NOT NULL, \`audioOverview\` text NOT NULL, \`videoOverview\` text NOT NULL, \`flashcards\` json NOT NULL, \`quiz\` json NOT NULL, \`createdAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, \`updatedAt\` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, UNIQUE INDEX \`IDX_3e6ed0f0403099676cedc7a291\` (\`documentId\`), UNIQUE INDEX \`REL_3e6ed0f0403099676cedc7a291\` (\`documentId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` ADD CONSTRAINT \`FK_0a87f37d9b3c8f29b6dc6286c1e\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` ADD CONSTRAINT \`FK_3e6ed0f0403099676cedc7a2910\` FOREIGN KEY (\`documentId\`) REFERENCES \`ai_doubt_documents\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` DROP FOREIGN KEY \`FK_3e6ed0f0403099676cedc7a2910\``);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_documents\` DROP FOREIGN KEY \`FK_0a87f37d9b3c8f29b6dc6286c1e\``);
        await queryRunner.query(`DROP INDEX \`REL_3e6ed0f0403099676cedc7a291\` ON \`ai_doubt_contents\``);
        await queryRunner.query(`DROP INDEX \`IDX_3e6ed0f0403099676cedc7a291\` ON \`ai_doubt_contents\``);
        await queryRunner.query(`DROP TABLE \`ai_doubt_contents\``);
        await queryRunner.query(`DROP TABLE \`ai_doubt_documents\``);
    }

}
