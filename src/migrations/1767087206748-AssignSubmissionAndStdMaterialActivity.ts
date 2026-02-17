import { MigrationInterface, QueryRunner } from "typeorm";

export class AssignSubmissionAndStdMaterialActivity1767087206748 implements MigrationInterface {
    name = 'AssignSubmissionAndStdMaterialActivity1767087206748'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`assignment_submissions\` (\`id\` varchar(36) NOT NULL, \`assignmentId\` varchar(36) NOT NULL, \`studentId\` varchar(36) NOT NULL, \`subjectId\` varchar(36) NOT NULL, \`fileUrl\` varchar(500) NOT NULL, \`comments\` text NULL, \`status\` enum ('submitted', 'graded', 'late', 'resubmitted') NOT NULL DEFAULT 'submitted', \`marks\` int NULL, \`totalMarks\` int NULL, \`feedback\` text NULL, \`gradedById\` varchar(36) NULL, \`gradedAt\` datetime NULL, \`isActive\` tinyint NOT NULL DEFAULT '1', \`submittedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`dueDate\` datetime NULL`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`acceptingSubmissions\` tinyint NOT NULL DEFAULT '1'`);
        await queryRunner.query(`ALTER TABLE \`study_materials\` ADD \`totalMarks\` int NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD \`studyMaterialId\` varchar(36) NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like', 'new_study_material') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` ADD CONSTRAINT \`FK_464fbdad2f21c5b38e45b950501\` FOREIGN KEY (\`studyMaterialId\`) REFERENCES \`study_materials\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD CONSTRAINT \`FK_6e8a68594fde52f61876a40489c\` FOREIGN KEY (\`assignmentId\`) REFERENCES \`study_materials\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD CONSTRAINT \`FK_dfb5017c979e0e8e47659b0da24\` FOREIGN KEY (\`studentId\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD CONSTRAINT \`FK_4cbefd66965b273dc212b2dd70b\` FOREIGN KEY (\`subjectId\`) REFERENCES \`subjects\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` ADD CONSTRAINT \`FK_4b8cbe54f70dfc59a42f1b95f4e\` FOREIGN KEY (\`gradedById\`) REFERENCES \`users\`(\`id\`) ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP FOREIGN KEY \`FK_4b8cbe54f70dfc59a42f1b95f4e\``);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP FOREIGN KEY \`FK_4cbefd66965b273dc212b2dd70b\``);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP FOREIGN KEY \`FK_dfb5017c979e0e8e47659b0da24\``);
        await queryRunner.query(`ALTER TABLE \`assignment_submissions\` DROP FOREIGN KEY \`FK_6e8a68594fde52f61876a40489c\``);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP FOREIGN KEY \`FK_464fbdad2f21c5b38e45b950501\``);
        await queryRunner.query(`ALTER TABLE \`activities\` CHANGE \`type\` \`type\` enum ('like', 'comment', 'reply', 'new_post', 'mutual_like', 'mutual_comment', 'mutual_reply', 'new_follower', 'comment_like', 'reply_like', 'mutual_comment_like', 'mutual_reply_like', 'story_like', 'mutual_story_like') NOT NULL`);
        await queryRunner.query(`ALTER TABLE \`activities\` DROP COLUMN \`studyMaterialId\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`totalMarks\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`acceptingSubmissions\``);
        await queryRunner.query(`ALTER TABLE \`study_materials\` DROP COLUMN \`dueDate\``);
        await queryRunner.query(`DROP TABLE \`assignment_submissions\``);
    }

}
