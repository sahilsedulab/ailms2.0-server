import { MigrationInterface, QueryRunner } from "typeorm";

export class SelfStudy1770192761752 implements MigrationInterface {
    name = 'SelfStudy1770192761752'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`student_notes\` (\`id\` varchar(36) NOT NULL, \`student_id\` varchar(255) NOT NULL, \`original_filename\` varchar(255) NOT NULL, \`file_path\` varchar(255) NOT NULL, \`file_size\` int NOT NULL, \`mime_type\` varchar(255) NOT NULL, \`extracted_text\` text NULL, \`subject\` varchar(255) NULL, \`is_processed\` tinyint NOT NULL DEFAULT 0, \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`student_notes\` ADD CONSTRAINT \`FK_260a8581782d7b51536ae22dfac\` FOREIGN KEY (\`student_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`student_notes\` DROP FOREIGN KEY \`FK_260a8581782d7b51536ae22dfac\``);
        await queryRunner.query(`DROP TABLE \`student_notes\``);
    }

}
