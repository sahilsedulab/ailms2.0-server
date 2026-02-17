import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { TournamentNode } from './TournamentNode';

@Entity('tournaments')
export class Tournament {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 50 })
    name!: string;

    @Column({ type: 'varchar', length: 20, default: 'COMMON' })
    type!: string; // COMMON, CODING, MATH

    @Column({ type: 'varchar', length: 20, default: 'SCHEDULED' })
    status!: string; // SCHEDULED, ACTIVE, COMPLETED

    @Column({ type: 'timestamp', precision: 6 })
    startTime!: Date;

    @Column({ type: 'timestamp', precision: 6, nullable: true })
    endTime!: Date;

    @Column({ type: 'int' })
    maxParticipants!: number;

    @Column({ type: 'int', default: 0 })
    currentParticipantsCount!: number;

    @Column({ type: 'json', nullable: true })
    globalModifier!: any;

    @OneToMany(() => TournamentNode, (node) => node.tournament)
    nodes!: TournamentNode[];

    @CreateDateColumn({ type: 'timestamp', precision: 6, default: () => 'CURRENT_TIMESTAMP(6)' })
    createdAt!: Date;

    @UpdateDateColumn({ 
        type: 'timestamp', 
        precision: 6, 
        default: () => 'CURRENT_TIMESTAMP(6)', 
        onUpdate: 'CURRENT_TIMESTAMP(6)' 
    })
    updatedAt!: Date;
}