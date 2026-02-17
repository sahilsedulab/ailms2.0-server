import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { AudioFile } from '../entities/Audio';

export class AudioRepository {
    private repository: Repository<AudioFile>;

    constructor() {
        this.repository = AppDataSource.getRepository(AudioFile);
    }

    async create(audioData: Partial<AudioFile>): Promise<AudioFile> {
        const audio = this.repository.create(audioData);
        return await this.repository.save(audio);
    }

    async findAll(): Promise<AudioFile[]> {
        return await this.repository.find({
            order: {
                createdAt: 'DESC'
            }
        });
    }

    async findById(id: number): Promise<AudioFile | null> {
        return await this.repository.findOne({
            where: { id }
        });
    }

    async update(id: number, audioData: Partial<AudioFile>): Promise<AudioFile | null> {
        await this.repository.update(id, audioData);
        return await this.findById(id);
    }

    async delete(id: number): Promise<boolean> {
        const result = await this.repository.delete(id);
        return result.affected !== 0;
    }
}