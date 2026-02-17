import { MigrationInterface, QueryRunner } from "typeorm";

export class PostVideo1770979915675 implements MigrationInterface {
    name = 'PostVideo1770979915675'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`posts\` ADD \`youtubeVideoId\` varchar(255) NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`posts\` DROP COLUMN \`youtubeVideoId\``);
    }

}
