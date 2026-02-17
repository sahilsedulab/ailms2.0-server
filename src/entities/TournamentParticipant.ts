import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, Unique, BeforeInsert } from 'typeorm';
import { Tournament } from './Tournament';
import { StudentProfile } from './StudentProfile';

@Entity('tournament_participants')
@Unique(['tournamentId', 'studentProfileId'])
export class TournamentParticipant {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36 })
    tournamentId!: string;

    @Column({ type: 'varchar', length: 36 })
    studentProfileId!: string;

    @Column({ type: 'int', default: 0 })
    score!: number;

    @Column({ type: 'json' })
    progressState!: {
        visitedNodeIds: string[];
        triggeredTrapIds: string[];
        currentX: number;
        currentY: number;
        energy: number;              // Energy/Stamina (0-100)
        isStunned: boolean;          // Trap stun status
        stunnedUntil: Date | null;   // Stun expiry timestamp
        cluesFound: number;          // Count of solved clues
        lastMoveTime: Date;          // For energy regeneration
    };

    @Column({ type: 'timestamp', precision: 6, nullable: true })
    finishedAt!: Date;

    @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'tournamentId' })
    tournament!: Tournament;

    @ManyToOne(() => StudentProfile, studentProfile => studentProfile.tournaments,{ onDelete: 'CASCADE' })
    @JoinColumn({ name: 'studentProfileId' })
    studentProfile!: StudentProfile;

    @CreateDateColumn({ 
        type: 'timestamp', 
        precision: 6, 
        default: () => 'CURRENT_TIMESTAMP(6)' 
    })
    createdAt!: Date;

    // Use this hook to set the default values before saving to DB
    @BeforeInsert()
    setInitialProgress() {
        if (!this.progressState) {
            this.progressState = {
                visitedNodeIds: [],
                triggeredTrapIds: [],
                currentX: 0,
                currentY: 0,
                energy: 100,              // Start with full energy
                isStunned: false,
                stunnedUntil: null,
                cluesFound: 0,
                lastMoveTime: new Date()
            };
        }
    }
}