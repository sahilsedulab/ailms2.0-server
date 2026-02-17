import { Repository } from 'typeorm';
import { TestAttempt, AttemptStatus } from '../entities/TestAttempt';
import AppDataSource from '../ormconfig';

export class TestAttemptRepository {
    private repository: Repository<TestAttempt>;

    constructor() {
        this.repository = AppDataSource.getRepository(TestAttempt);
    }

    async create(data: Partial<TestAttempt>): Promise<TestAttempt> {
        const attempt = this.repository.create(data);
        return await this.repository.save(attempt);
    }

    async findActiveAttempt(studentId: string, testId: string): Promise<TestAttempt | null> {
        return await this.repository.findOne({
            where: {
                studentId,
                testId,
                status: AttemptStatus.IN_PROGRESS,
            },
        });
    }

    async findById(id: string): Promise<TestAttempt | null> {
        return await this.repository.findOne({ where: { id } });
    }

    async update(
        id: string,
        data: Partial<TestAttempt>
    ): Promise<TestAttempt | null> {
        await this.repository.update(id, data);
        return this.findById(id);
    }

    async findByStudentAndTest(studentId: string, testId: string): Promise<TestAttempt | null> {
        return await this.repository.findOne({
            where: {
                studentId,
                testId,
            },
            relations: ['test'],
        });
    }

    async findByStudentGivenTest(studentId: string): Promise<TestAttempt[]> {
        return await this.repository.find({
            where: {
                studentId,
            },
            relations: ['test'],
        });
    }

    async findSubmittedTestAttempt(
        studentId: string,
        testId: string
    ): Promise<TestAttempt | null> {
        return await this.repository.findOne({
            where: {
                studentId,
                testId,
                status: AttemptStatus.SUBMITTED,
            },
            relations: ['test'],
        });
    }

    async findStudentsByTestId(testId: string) {
        return this.repository.find({
            where: { testId },
            relations: ['student'],
            select: {
                testId: true,
                status: true,
                totalMarks: true,
                student: true
            },
            order: { startedAt: 'DESC' },
        });
    }
}
