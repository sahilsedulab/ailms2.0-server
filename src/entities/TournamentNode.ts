import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { Tournament } from './Tournament';

@Entity('tournament_nodes')
export class TournamentNode {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    tournamentId!: string;

    @Column({ type: 'varchar', length: 20 })
    nodeType!: string; // CLUE, TRAP, TREASURE

    @Column({ type: 'int' })
    x!: number;

    @Column({ type: 'int' })
    y!: number;

    @Column({ type: 'json' })
    challengeConfig!: {
        twistType: string; // LOGIC_PUZZLE, SEQUENCE_MEMORY, etc.
        data: any;         // The actual puzzle content
        difficulty: number;
    };

    @Column({ type: 'json', nullable: true })
    trapEffect!: {
        type: string; // TIME_PENALTY, BLINDNESS, SHAKE
        value: number;
    };

    @ManyToOne(() => Tournament, (t) => t.nodes, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'tournamentId' })
    tournament!: Tournament;
}