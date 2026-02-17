import { MigrationInterface, QueryRunner } from "typeorm";

export class LecutureTableChangedEnum1768808935646 implements MigrationInterface {
    name = 'LecutureTableChangedEnum1768808935646'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`lectures\` CHANGE \`semester\` \`semester\` enum ('1', '2', '3', '4', '5', '6', '7', '8') NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`lectures\` CHANGE \`semester\` \`semester\` enum ('first', 'second', 'third', 'fourth', 'fifth', 'sixth') NOT NULL`);
    }

}
