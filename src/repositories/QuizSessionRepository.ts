import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { QuizSession } from '../entities/QuizSession';

export class QuizSessionRepository {
    public repository: Repository<QuizSession>;

    constructor() {
        this.repository = AppDataSource.getRepository(QuizSession);
    }

    async create(sessionData: Partial<QuizSession>): Promise<QuizSession> {
        const session = this.repository.create(sessionData);
        return await this.repository.save(session);
    }

    async findById(id: string): Promise<QuizSession | null> {
        return await this.repository.findOne({
            where: { id },
            relations: ['studentProfile', 'turns']
        });
    }

    async findActiveSession(studentProfileId: string): Promise<QuizSession | null> {
        return await this.repository.findOne({
            where: { 
                studentProfile: { id: studentProfileId },
                status: 'IN_PROGRESS'
            },
            order: { startedAt: 'DESC' }
        });
    }

    async update(id: string, data: Partial<QuizSession>): Promise<QuizSession | null> {
        await this.repository.update(id, data);
        return await this.findById(id);
    }
}