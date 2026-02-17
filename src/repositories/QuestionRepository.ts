import { Repository } from 'typeorm';
import AppDataSource from '../ormconfig';
import { Question } from '../entities/Questions';

export class QuestionRepository {
  private repository: Repository<Question>;

  constructor() {
    this.repository = AppDataSource.getRepository(Question);
  }

  async create(data: Partial<Question>): Promise<Question> {
    const question = this.repository.create(data);
    return await this.repository.save(question);
  }

  async findByTestId(testId: string): Promise<Question[]> {
    return await this.repository.find({
      where: { testId },
    });
  }

  // async save(question: Question | Question[]): Promise<Question | Question[]> {
  //   return await this.repository.save(question);
  // }

  async findById(id: string): Promise<Question | null> {
    return await this.repository.findOne({
      where: { id },
    });
  }

  async update(id: string,data: Partial<Question>): Promise<Question | null> {
    await this.repository.update({ id }, data);
    return this.findById(id);
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete({ id });
  }

  async countByTestId(testId: string): Promise<number> {
  return await this.repository.count({
    where: { testId },
  });
}

}
