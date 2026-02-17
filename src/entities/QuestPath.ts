import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('quest_paths')
export class QuestPath {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    subjectName?: string; 

    @Column({ type: 'varchar', length: 255 })
    chapterName!: string; 

    @Column({ type: 'tinyint', default: 0 })
    isTemplate!: number; 

    @Column({ type: 'varchar', length: 100 })
    biomeType!: string; 

    @Column({ type: 'int' })
    order!: number;

    @Column({ type: 'json', nullable: true })
    bossData?: any; 

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}