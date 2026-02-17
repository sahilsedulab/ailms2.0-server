import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateVivaScheduleTable1770982341009 implements MigrationInterface {
    name = 'CreateVivaScheduleTable1770982341009'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
        CREATE TABLE \`viva_schedules\` (
            \`id\` varchar(36) NOT NULL,
            \`facultyId\` varchar(255) NOT NULL,
            \`subjectId\` varchar(255) NOT NULL,
            \`scheduledDate\` date NOT NULL,
            \`scheduledTime\` time NOT NULL,
            \`message\` varchar(255) NOT NULL,
            \`description\` text NOT NULL,
            \`departmentId\` varchar(255) NULL,
            \`collegeId\` varchar(255) NULL,
            \`universityId\` varchar(255) NULL,
            \`isActive\` tinyint NOT NULL DEFAULT '1',
            \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
            \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
            INDEX \`IDX_b062fb3e872bf7ceefd3cc6c52\` (\`facultyId\`),
            INDEX \`IDX_76185d7d49eb0e49392e5adc7c\` (\`subjectId\`),
            INDEX \`IDX_07be5ff3915f39f5b70a755b3b\` (\`scheduledDate\`),
            PRIMARY KEY (\`id\`)
        ) ENGINE=InnoDB
        `);
        await queryRunner.query(`ALTER TABLE \`viva_schedules\` ADD CONSTRAINT \`FK_b062fb3e872bf7ceefd3cc6c522\` FOREIGN KEY (\`facultyId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`viva_schedules\` ADD CONSTRAINT \`FK_76185d7d49eb0e49392e5adc7cf\` FOREIGN KEY (\`subjectId\`) REFERENCES \`subjects\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop foreign keys first
    await queryRunner.query(`
        ALTER TABLE \`viva_schedules\`
        DROP FOREIGN KEY \`FK_76185d7d49eb0e49392e5adc7cf\`
    `);

    await queryRunner.query(`
        ALTER TABLE \`viva_schedules\`
        DROP FOREIGN KEY \`FK_b062fb3e872bf7ceefd3cc6c522\`
    `);

    // Drop indexes (ONLY ONCE each)
    await queryRunner.query(`
        DROP INDEX \`IDX_b062fb3e872bf7ceefd3cc6c52\`
        ON \`viva_schedules\`
    `);

    await queryRunner.query(`
        DROP INDEX \`IDX_76185d7d49eb0e49392e5adc7c\`
        ON \`viva_schedules\`
    `);

    await queryRunner.query(`
        DROP INDEX \`IDX_07be5ff3915f39f5b70a755b3b\`
        ON \`viva_schedules\`
    `);

    // Finally drop table
    await queryRunner.query(`
        DROP TABLE \`viva_schedules\`
    `);
    }
}
