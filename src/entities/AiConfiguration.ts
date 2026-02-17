import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

export enum AIProvider {
    OLLAMA = 'OLLAMA',
    GEMINI = 'GEMINI'
}

@Entity('ai_configurations')
export class AiConfiguration {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({
        type: 'enum',
        enum: AIProvider,
        default: AIProvider.GEMINI
    })
    primaryProvider!: AIProvider;

    @Column({
        type: 'json'
    })
    ollamaModels: string[] = ['qwen2.5:latest'];

    @Column({
        type: 'json'
    })
    geminiModels: string[] = [
        'gemini-3-flash-preview',
        'gemini-2.5-flash',
        'gemini-2.5-pro',
        'gemini-2.5-flash-lite'
    ];

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
