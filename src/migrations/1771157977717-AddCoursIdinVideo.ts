import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCoursIdinVideo1771157977717 implements MigrationInterface {
    name = 'AddCoursIdinVideo1771157977717'

    public async up(queryRunner: QueryRunner): Promise<void> {
       
        await queryRunner.query(`ALTER TABLE \`videos\` ADD \`courseId\` varchar(36) NULL`);
       
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
      
        await queryRunner.query(`ALTER TABLE \`videos\` DROP COLUMN \`courseId\``);
        
    }

}
