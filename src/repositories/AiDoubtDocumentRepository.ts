import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { AiDoubtDocument } from '../entities/AiDoubtDocument';

export class AiDoubtDocumentRepository {
    private repository: Repository<AiDoubtDocument>;

    constructor() {
        this.repository = AppDataSource.getRepository(AiDoubtDocument);
    }

    async create(data: Partial<AiDoubtDocument>): Promise<AiDoubtDocument> {
        const document = this.repository.create(data);
        return await this.repository.save(document);
    }

    async findById(id: string): Promise<AiDoubtDocument | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ['user']
        });
    }

    async findByUserId(userId: string): Promise<AiDoubtDocument[]> {
        return await this.repository.find({
            where: { userId },
            order: { uploadedAt: 'DESC' }
        });
    }

    async update(id: string, data: Partial<AiDoubtDocument>): Promise<AiDoubtDocument | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }

    async delete(id: string): Promise<boolean> {
        const result = await this.repository.delete(id);
        return result.affected !== 0;
    }

    async markAsProcessed(id: string): Promise<void> {
        await this.repository.update(id, { processed: 1 });
    }
}
