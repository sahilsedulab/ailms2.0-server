import { MigrationInterface, QueryRunner } from "typeorm";

export class DeleteTopicPlansTopicTasksTable1769606279398 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1. Drop the Foreign Key connecting Tasks to Plans
        // (We must do this before we can delete the Plans table)
        const tableTasks = await queryRunner.getTable("topic_tasks");
        const foreignKeyTask = tableTasks?.foreignKeys.find(fk => fk.columnNames.indexOf("topicPlanId") !== -1);
        try {
            await queryRunner.query(`ALTER TABLE \`topic_tasks\` DROP FOREIGN KEY \`FK_6e2e3bac3ffb0a27c8b122a4eff\``);
        } catch (e) {
            // Ignore error if FK already gone
        }

        // 2. Drop the Foreign Key connecting Plans to Users
        try {
            await queryRunner.query(`ALTER TABLE \`topic_plans\` DROP FOREIGN KEY \`FK_44924531eeb33510e7219d5c246\``);
        } catch (e) {
            // Ignore error if FK already gone
        }

        // 3. Now it is safe to drop the tables
        // Drop 'topic_tasks' first (Child)
        await queryRunner.query(`DROP TABLE IF EXISTS \`topic_tasks\``);
        
        // Drop 'topic_plans' second (Parent)
        await queryRunner.query(`DROP TABLE IF EXISTS \`topic_plans\``);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // This is where you would put the code to restore the tables.
        // Since you deleted the entity files, you can leave this empty.
    }

}
