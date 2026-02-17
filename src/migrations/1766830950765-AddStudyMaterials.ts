import { MigrationInterface, QueryRunner } from "typeorm";

export class AddStudyMaterials1766830950765 implements MigrationInterface {
    name = 'AddStudyMaterials1766830950765'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`study_materials\` (\`id\` varchar(36) NOT NULL, \`title\` varchar(255) NOT NULL, \`description\` text NULL, \`type\` enum ('syllabus', 'assignment', 'pyq', 'note') NOT NULL DEFAULT 'note', \`fileUrl\` varchar(500) NOT NULL, \`isActive\` tinyint NOT NULL DEFAULT '1', \`subjectId\` varchar(36) NOT NULL, \`uploadedById\` varchar(36) NOT NULL, \`uploadedByRole\` varchar(50) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD CONSTRAINT \`FK_f960c48b802183cdfda495c9836\` FOREIGN KEY (\`subjectId\`) REFERENCES \`subjects\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD CONSTRAINT \`FK_1a46656783da93138ac9cf9c238\` FOREIGN KEY (\`uploadedById\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP FOREIGN KEY \`FK_1a46656783da93138ac9cf9c238\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP FOREIGN KEY \`FK_f960c48b802183cdfda495c9836\``);
        await queryRunner.query(`DROP TABLE \`study_materials\``);
    }

}
