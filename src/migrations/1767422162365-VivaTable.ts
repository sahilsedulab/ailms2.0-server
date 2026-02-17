import { MigrationInterface, QueryRunner } from "typeorm";

export class VivaTable1767422162365 implements MigrationInterface {
    name = 'VivaTable1767422162365'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`viva\` (\`id\` varchar(36) NOT NULL, \`facultyId\` varchar(255) NOT NULL, \`studentId\` varchar(255) NOT NULL, \`roomName\` varchar(255) NOT NULL, \`startedAt\` timestamp NOT NULL, \`expiresAt\` timestamp NOT NULL, \`status\` enum ('IN_PROGRESS', 'EXPIRED', 'COMPLETED') NOT NULL DEFAULT 'IN_PROGRESS', \`facultyJoined\` tinyint NOT NULL DEFAULT 1, \`studentJoined\` tinyint NOT NULL DEFAULT 0, \`closedReason\` varchar(255) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), INDEX \`IDX_43c5558d89b3675b1a4fecee39\` (\`expiresAt\`), INDEX \`IDX_cb46dfd2e38d6adafc8286f795\` (\`facultyId\`, \`studentId\`), UNIQUE INDEX \`IDX_6bb945f06b03a42394fbabfdb2\` (\`roomName\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX \`IDX_6bb945f06b03a42394fbabfdb2\` ON \`viva\``);
        await queryRunner.query(`DROP INDEX \`IDX_cb46dfd2e38d6adafc8286f795\` ON \`viva\``);
        await queryRunner.query(`DROP INDEX \`IDX_43c5558d89b3675b1a4fecee39\` ON \`viva\``);
        await queryRunner.query(`DROP TABLE \`viva\``);
    }

}
