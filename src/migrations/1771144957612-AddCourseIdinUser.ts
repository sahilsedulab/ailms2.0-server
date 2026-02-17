import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCourseIdinUser1771144957612 implements MigrationInterface {
    name = 'AddCourseIdinUser1771144957612'

    public async up(queryRunner: QueryRunner): Promise<void> {
      
      
        await queryRunner.query(`ALTER TABLE \`users\` ADD \`courseId\` varchar(36) NULL`);
       
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
      
        await queryRunner.query(`ALTER TABLE \`users\` DROP COLUMN \`courseId\``);
        
    }

}
