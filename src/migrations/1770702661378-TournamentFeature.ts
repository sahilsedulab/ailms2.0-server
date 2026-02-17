import { MigrationInterface, QueryRunner } from "typeorm";

export class TournamentFeature1770702661378 implements MigrationInterface {
    name = 'TournamentFeature1770702661378'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`tournament_nodes\` (\`id\` varchar(36) NOT NULL, \`tournamentId\` varchar(36) NOT NULL, \`nodeType\` varchar(20) NOT NULL, \`x\` int NOT NULL, \`y\` int NOT NULL, \`challengeConfig\` json NOT NULL, \`trapEffect\` json NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`tournaments\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(50) NOT NULL, \`type\` varchar(20) NOT NULL DEFAULT 'COMMON', \`status\` varchar(20) NOT NULL DEFAULT 'SCHEDULED', \`startTime\` timestamp(6) NOT NULL, \`endTime\` timestamp(6) NULL, \`maxParticipants\` int NOT NULL, \`currentParticipantsCount\` int NOT NULL DEFAULT '0', \`globalModifier\` json NULL, \`createdAt\` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`tournament_participants\` (\`id\` varchar(36) NOT NULL, \`tournamentId\` varchar(36) NOT NULL, \`studentProfileId\` varchar(36) NOT NULL, \`score\` int NOT NULL DEFAULT '0', \`progressState\` json NOT NULL, \`finishedAt\` timestamp(6) NULL, \`createdAt\` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_089faeb29fc2cc71f0761088e9\` (\`tournamentId\`, \`studentProfileId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`tournament_nodes\` ADD CONSTRAINT \`FK_7b35572cb819c492948cc7ae467\` FOREIGN KEY (\`tournamentId\`) REFERENCES \`tournaments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`tournament_participants\` ADD CONSTRAINT \`FK_dd7f9ba71e65bcd4b61b014ad42\` FOREIGN KEY (\`tournamentId\`) REFERENCES \`tournaments\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`tournament_participants\` ADD CONSTRAINT \`FK_1d1d74916464bf820c8ba1e53ed\` FOREIGN KEY (\`studentProfileId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`tournament_participants\` DROP FOREIGN KEY \`FK_1d1d74916464bf820c8ba1e53ed\``);
        await queryRunner.query(`ALTER TABLE \`tournament_participants\` DROP FOREIGN KEY \`FK_dd7f9ba71e65bcd4b61b014ad42\``);
        await queryRunner.query(`ALTER TABLE \`tournament_nodes\` DROP FOREIGN KEY \`FK_7b35572cb819c492948cc7ae467\``);
        await queryRunner.query(`DROP INDEX \`IDX_089faeb29fc2cc71f0761088e9\` ON \`tournament_participants\``);
        await queryRunner.query(`DROP TABLE \`tournament_participants\``);
        await queryRunner.query(`DROP TABLE \`tournaments\``);
        await queryRunner.query(`DROP TABLE \`tournament_nodes\``);
    }

}
