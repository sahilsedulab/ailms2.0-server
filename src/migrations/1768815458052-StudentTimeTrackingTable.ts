import { MigrationInterface, QueryRunner } from "typeorm";

export class StudentTimeTrackingTable1768815458052 implements MigrationInterface {
    name = 'StudentTimeTrackingTable1768815458052'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`feature_time_tracking\` (\`id\` int NOT NULL AUTO_INCREMENT, \`feature\` enum ('AI_LEARNING_HUB', 'AI_STUDY_PLANNER', 'AI_CHALLENGE_ARENA', 'ASSIGNMENT', 'STUDY_MATERIAL', 'VIDEOS', 'BRAINWAVE_ENTERTAINMENT') NOT NULL, \`trackedDate\` date NOT NULL, \`timeSpent\` int NOT NULL DEFAULT '0', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`user_id\` varchar(36) NULL, INDEX \`IDX_aa0670f38b030d240e96fdb8e7\` (\`user_id\`, \`trackedDate\`), UNIQUE INDEX \`IDX_245115627ed59e4e7e9a8749a8\` (\`user_id\`, \`feature\`, \`trackedDate\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` ADD CONSTRAINT \`FK_579a22f0fb0962e82a0074e9f73\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` DROP FOREIGN KEY \`FK_579a22f0fb0962e82a0074e9f73\``);
        await queryRunner.query(`DROP INDEX \`IDX_245115627ed59e4e7e9a8749a8\` ON \`feature_time_tracking\``);
        await queryRunner.query(`DROP INDEX \`IDX_aa0670f38b030d240e96fdb8e7\` ON \`feature_time_tracking\``);
        await queryRunner.query(`DROP TABLE \`feature_time_tracking\``);
    }

}
