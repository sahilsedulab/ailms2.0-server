import { Repository } from "typeorm";
import AppDataSource from "../ormconfig";
import { QuestPath } from "../entities/QuestPath";

export class QuestPathRepository {
    private repository: Repository<QuestPath>;

    constructor() {
        this.repository = AppDataSource.getRepository(QuestPath);
    }

    /** Find path by subject string */
    async findBySubject(subjectName: string): Promise<QuestPath[]> {
        return await this.repository.find({
            where: { subjectName },
            order: { order: "ASC" }
        });
    }

    /** Get the 5-chapter template for a default world theme */
    async getDefaultTemplate(): Promise<QuestPath[]> {
        return await this.repository.find({
            where: { isTemplate: 1 },
            order: { order: "ASC" }
        });
    }

    /** Save a new procedural path */
    async savePath(data: Partial<QuestPath>): Promise<QuestPath> {
        const path = this.repository.create(data);
        return await this.repository.save(path);
    }
}