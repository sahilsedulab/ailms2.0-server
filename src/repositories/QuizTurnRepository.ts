import { Repository, Not } from 'typeorm';
import AppDataSource from '../ormconfig';
import { QuizTurn } from '../entities/QuizTurn';

export class QuizTurnRepository {
    public repository: Repository<QuizTurn>;

    constructor() {
        this.repository = AppDataSource.getRepository(QuizTurn);
    }

    async create(turnData: Partial<QuizTurn>): Promise<QuizTurn> {
        const turn = this.repository.create(turnData);
        return await this.repository.save(turn);
    }

    async findLatestBySession(sessionId: string): Promise<QuizTurn | null> {
        return await this.repository.findOne({
            where: { session: { id: sessionId } },
            order: { createdAt: 'DESC' }
        });
    }

    async update(id: string, data: Partial<QuizTurn>): Promise<QuizTurn | null> {
        await this.repository.update(id, data);
        return await this.repository.findOneBy({ id });
    }

    /**
     * Count how many turns have been answered (have transcribedText)
     */
    async countAnsweredBySession(sessionId: string): Promise<number> {
        return await this.repository.count({
            where: { 
                session: { id: sessionId },
                transcribedText: Not(null) as any // Only count answered turns
            }
        });
    }

    /**
     * Count total turns for a session
     */
    async countTotalBySession(sessionId: string): Promise<number> {
        return await this.repository.count({
            where: { 
                session: { id: sessionId }
            }
        });
    }
}