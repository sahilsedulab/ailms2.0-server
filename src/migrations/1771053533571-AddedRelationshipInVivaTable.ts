import { MigrationInterface, QueryRunner } from "typeorm";

export class AddedRelationshipInVivaTable1771053533571 implements MigrationInterface {
    name = 'AddedRelationshipInVivaTable1771053533571'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`viva\` ADD CONSTRAINT \`FK_7d36b18ea8f2d5fb756ca5bcc6f\` FOREIGN KEY (\`facultyId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`viva\` ADD CONSTRAINT \`FK_25e68795088c36556b714b9f154\` FOREIGN KEY (\`studentId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`viva\` ADD CONSTRAINT \`FK_3c27c9ec91ba59d0929535ad36d\` FOREIGN KEY (\`subjectId\`) REFERENCES \`subjects\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`viva\` DROP FOREIGN KEY \`FK_3c27c9ec91ba59d0929535ad36d\``);
        await queryRunner.query(`ALTER TABLE \`viva\` DROP FOREIGN KEY \`FK_25e68795088c36556b714b9f154\``);
        await queryRunner.query(`ALTER TABLE \`viva\` DROP FOREIGN KEY \`FK_7d36b18ea8f2d5fb756ca5bcc6f\``);
    }

}
