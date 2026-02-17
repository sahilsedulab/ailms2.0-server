import { MigrationInterface, QueryRunner } from "typeorm";

export class AddStudentIdVivaSchedule1770985324619 implements MigrationInterface {
    name = 'AddStudentIdVivaSchedule1770985324619'

public async up(queryRunner: QueryRunner): Promise<void> {

    // Step 1: Add column as NULL
    await queryRunner.query(`
        ALTER TABLE \`viva_schedules\`
        ADD \`studentId\` varchar(255) NULL
    `);

    await queryRunner.query(`
        CREATE INDEX \`IDX_7b72d547edce6581ebb1354c99\`
        ON \`viva_schedules\` (\`studentId\`)
    `);

    // Step 4: Add foreign key
    await queryRunner.query(`
        ALTER TABLE \`viva_schedules\`
        ADD CONSTRAINT \`FK_7b72d547edce6581ebb1354c995\`
        FOREIGN KEY (\`studentId\`)
        REFERENCES \`users\`(\`id\`)
        ON DELETE CASCADE
        ON UPDATE NO ACTION
    `);
}

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`viva_schedules\`
            DROP FOREIGN KEY \`FK_7b72d547edce6581ebb1354c995\`
        `);

        await queryRunner.query(`
            DROP INDEX \`IDX_7b72d547edce6581ebb1354c99\`
            ON \`viva_schedules\`
        `);

        await queryRunner.query(`
            ALTER TABLE \`viva_schedules\`
            DROP COLUMN \`studentId\`
        `);
    }
}
