import { MigrationInterface, QueryRunner } from "typeorm";

export class CourseIDinNotice1771143930569 implements MigrationInterface {
    name = 'CourseIDinNotice1771143930569'

    public async up(queryRunner: QueryRunner): Promise<void> {
        
        await queryRunner.query(`ALTER TABLE \`notices\` ADD \`courseId\` varchar(36) NULL`);
       
        await queryRunner.query(`CREATE INDEX \`IDX_ebe731fd0105c72cbc55faeb19\` ON \`notices\` (\`courseId\`)`);
        
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        
        await queryRunner.query(`DROP INDEX \`IDX_ebe731fd0105c72cbc55faeb19\` ON \`notices\``);
       
        await queryRunner.query(`ALTER TABLE \`notices\` DROP COLUMN \`courseId\``);
        
    }

}
