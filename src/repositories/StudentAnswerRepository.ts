import { Repository } from 'typeorm';
import { StudentAnswer } from '../entities/StudentAnswer';
import AppDataSource from '../ormconfig';

export class StudentAnswerRepository {
    private repository: Repository<StudentAnswer>;

    constructor() {
        this.repository = AppDataSource.getRepository(StudentAnswer);
    }
  async create(data: Partial<StudentAnswer>): Promise<StudentAnswer> {
    const answer = this.repository.create(data);
    return await this.repository.save(answer);
  }

  async findByAttemptAndQuestion( attemptId: string, questionId: string): Promise<StudentAnswer | null> {
    return await this.repository.findOne({
      where: { attemptId, questionId },
    });
  }

  async update(
    id: string,
    data: Partial<StudentAnswer>
  ): Promise<StudentAnswer | null> {
    await this.repository.update(id, data);
    return this.findById(id);
  }

  async findById(id: string): Promise<StudentAnswer | null> {
    return await this.repository.findOne({ where: { id } });
  }

  async findByAttempt(attemptId: string): Promise<StudentAnswer[]> {
    return await this.repository.find({
      where: { attemptId },
      relations: ['question'],
    });
  }

  async findByTestId(testId: string) {
    return this.repository
      .createQueryBuilder('answer')
      // .leftJoinAndSelect('answer.student', 'student')
      .leftJoinAndSelect('answer.question', 'question')
      .leftJoinAndSelect('answer.attempt', 'attempt')
      .where('attempt.testId = :testId', { testId })
      .orderBy('answer.answeredAt', 'ASC')
      .getMany();
  }

  async findByAttemptId(attemptId: string) {
    return this.repository.find({
      where: { attemptId },
      relations: ['student', 'question'],
      order: { answeredAt: 'ASC' },
    });
  }
}
