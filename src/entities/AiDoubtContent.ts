import { Entity, PrimaryGeneratedColumn, Column, OneToOne, JoinColumn } from 'typeorm';
import { AiDoubtDocument } from './AiDoubtDocument';

@Entity('ai_doubt_contents')
export class AiDoubtContent {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 36, unique: true })
    documentId!: string;

    @OneToOne(() => AiDoubtDocument, { nullable: false })
    @JoinColumn({ name: 'documentId' })
    document!: AiDoubtDocument;

    @Column({ type: 'json', nullable: true })
    mindMap!: any;

    @Column({ type: 'text', nullable: true })
    audioOverview!: string;

    @Column({ type: 'text', nullable: true })
    videoOverview!: string;

    @Column({ type: 'json', nullable: true })
    flashcards!: any[];

    @Column({ type: 'json', nullable: true })
    quiz!: any[];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
