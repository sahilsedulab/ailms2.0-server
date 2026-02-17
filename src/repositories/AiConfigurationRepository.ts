import { AiConfiguration } from '../entities/AiConfiguration';
import AppDataSource from '../ormconfig';

export class AiConfigurationRepository {
    private repository = AppDataSource.getRepository(AiConfiguration);

    async findOne() {
        return this.repository.findOne({ where: { id: 1 } });
    }

    async create(data: Partial<AiConfiguration>) {
        const config = this.repository.create(data);
        return this.repository.save(config);
    }

    async save(config: AiConfiguration) {
        return this.repository.save(config);
    }
}

export default new AiConfigurationRepository();
