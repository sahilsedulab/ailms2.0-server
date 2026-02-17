import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateVideosTable1767099534798 implements MigrationInterface {
    name = 'CreateVideosTable1767099534798'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`videos\` (\`id\` varchar(36) NOT NULL, \`youtubeVideoId\` varchar(36) NULL, \`division\` varchar(255) NULL, \`semester\` varchar(255) NULL, \`departmentId\` varchar(36) NULL, \`universityId\` varchar(36) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`videos\` ADD CONSTRAINT \`FK_2198fd135971cdf14dad827b76f\` FOREIGN KEY (\`departmentId\`) REFERENCES \`departments\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`videos\` ADD CONSTRAINT \`FK_2049700bd8929378799299c29b7\` FOREIGN KEY (\`universityId\`) REFERENCES \`universities\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`videos\` DROP FOREIGN KEY \`FK_2049700bd8929378799299c29b7\``);
        await queryRunner.query(`ALTER TABLE \`videos\` DROP FOREIGN KEY \`FK_2198fd135971cdf14dad827b76f\``);
        await queryRunner.query(`DROP TABLE \`videos\``);
    }

}
