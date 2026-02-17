import { MigrationInterface, QueryRunner } from "typeorm";

export class OdyssseyGameTableandFeatureTimeTrackChange1770205015189 implements MigrationInterface {
    name = 'OdyssseyGameTableandFeatureTimeTrackChange1770205015189'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`quest_paths\` (\`id\` varchar(36) NOT NULL, \`subjectName\` varchar(255) NULL, \`chapterName\` varchar(255) NOT NULL, \`isTemplate\` tinyint NOT NULL DEFAULT '0', \`biomeType\` varchar(100) NOT NULL, \`order\` int NOT NULL, \`bossData\` json NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`student_odyssey_progress\` (\`id\` varchar(36) NOT NULL, \`studentProfileId\` varchar(36) NOT NULL, \`subjectName\` varchar(255) NOT NULL, \`currentQuestPathId\` varchar(36) NOT NULL, \`experiencePoints\` int NOT NULL DEFAULT '0', \`status\` varchar(50) NOT NULL DEFAULT 'EXPLORING', \`createdAt\` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_c5e7f675cd804689c800eaa5ef\` (\`studentProfileId\`, \`subjectName\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE UNIQUE INDEX \`IDX_33c67b5e9c377c62cbaa8d9755\` ON \`feature_time_tracking\` (\`user_id\`, \`feature\`)`);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` ADD CONSTRAINT \`FK_579a22f0fb0962e82a0074e9f73\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`student_odyssey_progress\` ADD CONSTRAINT \`FK_7568c065f91729bee4e74732b3b\` FOREIGN KEY (\`studentProfileId\`) REFERENCES \`student_profiles\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`student_odyssey_progress\` ADD CONSTRAINT \`FK_d76730266634ba8318113c004dd\` FOREIGN KEY (\`currentQuestPathId\`) REFERENCES \`quest_paths\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_odyssey_progress\` DROP FOREIGN KEY \`FK_d76730266634ba8318113c004dd\``);
        await queryRunner.query(`ALTER TABLE \`student_odyssey_progress\` DROP FOREIGN KEY \`FK_7568c065f91729bee4e74732b3b\``);
        await queryRunner.query(`ALTER TABLE \`feature_time_tracking\` DROP FOREIGN KEY \`FK_579a22f0fb0962e82a0074e9f73\``);
        await queryRunner.query(`DROP INDEX \`IDX_33c67b5e9c377c62cbaa8d9755\` ON \`feature_time_tracking\``);
        await queryRunner.query(`DROP INDEX \`IDX_c5e7f675cd804689c800eaa5ef\` ON \`student_odyssey_progress\``);
        await queryRunner.query(`DROP TABLE \`student_odyssey_progress\``);
        await queryRunner.query(`DROP TABLE \`quest_paths\``);
    }

}
