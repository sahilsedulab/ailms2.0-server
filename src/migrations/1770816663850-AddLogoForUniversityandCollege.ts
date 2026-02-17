import { MigrationInterface, QueryRunner } from "typeorm";

export class AddLogoForUniversityandCollege1770816663850 implements MigrationInterface {
    name = 'AddLogoForUniversityandCollege1770816663850'

    public async up(queryRunner: QueryRunner): Promise<void> {
       
        await queryRunner.query(`ALTER TABLE \`universities\` ADD \`logoUrl\` varchar(500) NULL`);
        await queryRunner.query(`ALTER TABLE \`colleges\` ADD \`logoUrl\` varchar(500) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`colleges\` DROP COLUMN \`logoUrl\``);
        await queryRunner.query(`ALTER TABLE \`universities\` DROP COLUMN \`logoUrl\``);
        
    }

}
