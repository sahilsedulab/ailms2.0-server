import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

@Entity({ name: 'audio_files' })
export class AudioFile {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 255, nullable: false })
    title!: string;

    @Column({ type: 'text', nullable: false })
    description!: string;

    @Column({ type: 'int', nullable: false })
    frequency!: number;

    @Column({ type: 'varchar', length: 500, nullable: false })
    audioPath!: string;

    @Column({ type: 'varchar', length: 500, nullable: true, default: null })
    imagePath!: string | null;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}
