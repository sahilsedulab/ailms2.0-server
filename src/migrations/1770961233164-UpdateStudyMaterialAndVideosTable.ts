import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateStudyMaterialAndVideosTable1770961233164 implements MigrationInterface {
    name = 'UpdateStudyMaterialAndVideosTable1770961233164'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`videos\` ADD \`year\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`division\` json NULL`);
        
        await queryRunner.query(`
            UPDATE videos
            SET division = JSON_QUOTE(division)
            WHERE division IS NOT NULL
        `);

        // Step 2: Modify column type to JSON
        await queryRunner.query(`
            ALTER TABLE videos
            MODIFY division JSON NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            UPDATE \`videos\`
            SET \`division\` = JSON_UNQUOTE(JSON_EXTRACT(\`division\`, '$[0]'))
            WHERE \`division\` IS NOT NULL
        `);

        // 2️⃣ Change column type back to VARCHAR
        await queryRunner.query(`
            ALTER TABLE \`videos\`
            MODIFY \`division\` VARCHAR(255) NULL
        `);

        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`division\``);
        await queryRunner.query(`ALTER TABLE \`videos\` DROP COLUMN \`year\``);

    }

}
