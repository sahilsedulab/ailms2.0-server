import { MigrationInterface, QueryRunner } from "typeorm";

export class AIDoubtSolverNull1771155607983 implements MigrationInterface {
    name = 'AIDoubtSolverNull1771155607983'

    public async up(queryRunner: QueryRunner): Promise<void> {
     
     
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`mindMap\` \`mindMap\` json NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`audioOverview\` \`audioOverview\` text NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`videoOverview\` \`videoOverview\` text NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`flashcards\` \`flashcards\` json NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`quiz\` \`quiz\` json NULL`);
       
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`quiz\` \`quiz\` json NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`flashcards\` \`flashcards\` json NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`videoOverview\` \`videoOverview\` text NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`audioOverview\` \`audioOverview\` text NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`ai_doubt_contents\` CHANGE \`mindMap\` \`mindMap\` json NOT NULL`);
      
    }

}
