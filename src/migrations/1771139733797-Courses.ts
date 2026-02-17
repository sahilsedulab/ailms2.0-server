import { MigrationInterface, QueryRunner } from "typeorm";

export class Courses1771139733797 implements MigrationInterface {
    name = 'Courses1771139733797'

    public async up(queryRunner: QueryRunner): Promise<void> {
       
        await queryRunner.query(`ALTER TABLE \`subjects\` ADD \`courseId\` varchar(36) NULL`);
       
        await queryRunner.query(`ALTER TABLE \`subjects\` ADD CONSTRAINT \`FK_be7152766987a7bcdcac0401510\` FOREIGN KEY (\`courseId\`) REFERENCES \`courses\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
       
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
       
        await queryRunner.query(`ALTER TABLE \`subjects\` DROP FOREIGN KEY \`FK_be7152766987a7bcdcac0401510\``);
       
        await queryRunner.query(`ALTER TABLE \`subjects\` DROP COLUMN \`courseId\``);
        
    }

}
