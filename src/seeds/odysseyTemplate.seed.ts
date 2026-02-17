import AppDataSource from "../ormconfig";
import { QuestPath } from "../entities/QuestPath";
import logger from "../utils/logger";

export const seedOdysseyTemplates = async () => {
    try {
        const questPathRepo = AppDataSource.getRepository(QuestPath);

        // Check if templates already exist to avoid duplicates
        const count = await questPathRepo.count({ where: { isTemplate: 1 } });
        if (count > 0) {
            logger.info("[Seed] Odyssey templates already exist. Skipping...");
            return;
        }

        const templates = [
            { chapterName: "Template 1", isTemplate: 1, biomeType: "CyberCity", order: 1 },
            { chapterName: "Template 2", isTemplate: 1, biomeType: "NeonLabyrinth", order: 2 },
            { chapterName: "Template 3", isTemplate: 1, biomeType: "DigitalVoid", order: 3 },
            { chapterName: "Template 4", isTemplate: 1, biomeType: "DataCore", order: 4 },
            { chapterName: "Template 5", isTemplate: 1, biomeType: "SiliconSummit", order: 5 },
        ];

        await questPathRepo.save(templates);
        logger.info("[Seed] Success: Odyssey world templates seeded!");
    } catch (error) {
        logger.error("[Seed] Error seeding Odyssey templates:", error);
    }
};