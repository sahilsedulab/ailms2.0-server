import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { AiDoubtContent } from '../entities/AiDoubtContent';

export class AiDoubtContentRepository {
    private repository: Repository<AiDoubtContent>;

    constructor() {
        this.repository = AppDataSource.getRepository(AiDoubtContent);
    }

    async create(data: Partial<AiDoubtContent>): Promise<AiDoubtContent> {
        const content = this.repository.create(data);
        return await this.repository.save(content);
    }

    async findByDocumentId(documentId: string): Promise<AiDoubtContent | null> {
        return await this.repository.findOne({
            where: { documentId },
            relations: ['document']
        });
    }

    async update(documentId: string, data: Partial<AiDoubtContent>): Promise<AiDoubtContent | null> {
        await this.repository.update({ documentId }, data);
        return await this.findByDocumentId(documentId);
    }

    async delete(documentId: string): Promise<boolean> {
        const result = await this.repository.delete({ documentId });
        return result.affected !== 0;
    }
}
