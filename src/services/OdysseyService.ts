import { QuestPathRepository } from "../repositories/QuestPathRepository";
import { StudentOdysseyProgress } from "../entities/StudentOdysseyProgress";
import { QuestPath } from "../entities/QuestPath";
import aiOrchestrationService from "./AIOrchestrationService";
import AppDataSource from "../ormconfig";
import logger from "../utils/logger";

export class OdysseyService {
    private questPathRepo = new QuestPathRepository();
    private progressRepo = AppDataSource.getRepository(StudentOdysseyProgress);
    // Fixed: Initializing pathRepo to resolve the "Property does not exist" error
    private pathRepo = AppDataSource.getRepository(QuestPath);

    /**
     * Available biome themes for random selection
     */
    private readonly AVAILABLE_BIOMES = [
        'Desert',
        'CyberCity',
        'DigitalVoid',
        'AncientRuins',
        'FrozenTundra',
        'VolcanicWasteland',
        'NeonLabyrinth',
        'SubmergedCity',
        'CelestialPeaks',
        'DeepForest',
        'FloatingIslands',
        'IndustrialCore',
        'CrystalCaves',
        'GhostShip',
        'ClockworkTower',
        'MagmaChambers',
        'OvergrownSanctuary',
        'SkyFortress',
        'WitchsHut',
        'BioluminescentReef'
    ];

    /**
     * Get random biome types without repetition
     */
    private getRandomBiomes(count: number): string[] {
        const shuffled = [...this.AVAILABLE_BIOMES].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, Math.min(count, this.AVAILABLE_BIOMES.length));
    }

    /**
     * Enhanced JSON repair with multiple strategies
     */
    private repairJSON(jsonString: string): string {
        let repaired = jsonString;

        // Remove any BOM or invisible characters
        repaired = repaired.replace(/^\uFEFF/, '');
        repaired = repaired.replace(/[\u200B-\u200D\uFEFF]/g, ''); // Zero-width characters
        
        // Remove any text before the first { or [
        const firstBrace = repaired.indexOf('{');
        const firstBracket = repaired.indexOf('[');
        let startIndex = -1;
        
        if (firstBrace !== -1 && firstBracket !== -1) {
            startIndex = Math.min(firstBrace, firstBracket);
        } else if (firstBrace !== -1) {
            startIndex = firstBrace;
        } else if (firstBracket !== -1) {
            startIndex = firstBracket;
        }
        
        if (startIndex > 0) {
            repaired = repaired.substring(startIndex);
        }
        
        // Remove any text after the last } or ]
        const lastBrace = repaired.lastIndexOf('}');
        const lastBracket = repaired.lastIndexOf(']');
        const endIndex = Math.max(lastBrace, lastBracket);
        
        if (endIndex !== -1 && endIndex < repaired.length - 1) {
            repaired = repaired.substring(0, endIndex + 1);
        }
        
        // Remove comments (// and /* */) BEFORE processing strings
        repaired = repaired.replace(/\/\/.*$/gm, '');
        repaired = repaired.replace(/\/\*[\s\S]*?\*\//g, '');
        
        // Fix single quotes to double quotes (but be careful with apostrophes in content)
        // This is a simplified approach - replace single quotes that look like JSON delimiters
        repaired = repaired.replace(/:\s*'([^']*)'/g, ': "$1"'); // Property values
        repaired = repaired.replace(/\[\s*'([^']*)'/g, '["$1"'); // Array start
        repaired = repaired.replace(/,\s*'([^']*)'/g, ', "$1"'); // After comma
        
        // Fix unquoted property names (word followed by colon)
        repaired = repaired.replace(/([{,]\s*)([a-zA-Z_$][a-zA-Z0-9_$]*)(\s*):/g, '$1"$2":');
        
        // Fix unescaped newlines, tabs, and carriage returns in string values
        // Split by quotes and process only the string content parts
        const parts = repaired.split('"');
        for (let i = 1; i < parts.length; i += 2) {
            // This is inside a string (odd indices)
            parts[i] = parts[i]
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r')
                .replace(/\t/g, '\\t')
                .replace(/\\/g, '\\\\') // Escape backslashes
                .replace(/\\\\n/g, '\\n') // Fix double-escaped newlines
                .replace(/\\\\r/g, '\\r')
                .replace(/\\\\t/g, '\\t');
        }
        repaired = parts.join('"');
        
        // Remove trailing commas before closing braces/brackets
        repaired = repaired.replace(/,(\s*[}\]])/g, '$1');
        
        // Fix missing commas between array/object elements
        repaired = repaired.replace(/"\s*\n\s*"/g, '",\n"');
        repaired = repaired.replace(/}\s*\n\s*{/g, '},\n{');
        repaired = repaired.replace(/]\s*\n\s*\[/g, '],\n[');
        repaired = repaired.replace(/}(\s*){/g, '},\n{');
        repaired = repaired.replace(/](\s*)\[/g, '],\n[');
        
        // Fix missing commas after closing brackets/braces before opening ones
        repaired = repaired.replace(/}(\s*)"([^"]+)"(\s*):/g, '},\n"$2":');
        repaired = repaired.replace(/](\s*)"([^"]+)"(\s*):/g, '],\n"$2":');
        
        // Fix missing commas between string and number/boolean/null
        repaired = repaired.replace(/"(\s+)(true|false|null|\d)/gi, '", $2');
        
        // Fix missing commas between number and string
        repaired = repaired.replace(/(\d)(\s+)"/g, '$1, "');
        
        // Ensure proper closing of truncated JSON
        const openBraces = (repaired.match(/\{/g) || []).length;
        const closeBraces = (repaired.match(/\}/g) || []).length;
        const openBrackets = (repaired.match(/\[/g) || []).length;
        const closeBrackets = (repaired.match(/\]/g) || []).length;
        
        // Add missing closing brackets/braces
        for (let i = 0; i < openBrackets - closeBrackets; i++) {
            repaired += ']';
        }
        for (let i = 0; i < openBraces - closeBraces; i++) {
            repaired += '}';
        }
        
        // Remove any duplicate closing braces/brackets at the end
        repaired = repaired.replace(/(\}+|\]+)$/g, (match) => {
            return match.charAt(0);
        });
        
        // Fix multiple consecutive commas
        repaired = repaired.replace(/,+/g, ',');
        
        // Remove commas at the start of objects/arrays
        repaired = repaired.replace(/([{\[])\s*,/g, '$1');
        
        // Fix common Gemini issue: text after closing brace
        const lastValidBrace = repaired.lastIndexOf('}');
        const lastValidBracket = repaired.lastIndexOf(']');
        const lastValid = Math.max(lastValidBrace, lastValidBracket);
        if (lastValid !== -1 && lastValid < repaired.length - 1) {
            const afterContent = repaired.substring(lastValid + 1).trim();
            if (afterContent && !afterContent.match(/^[}\]]*$/)) {
                // There's non-bracket content after the last valid JSON
                repaired = repaired.substring(0, lastValid + 1);
            }
        }
        
        return repaired;
    }

    /**
     * Advanced JSON extraction and repair with multiple fallback strategies
     */
    private extractAndRepairJSON(content: string): any {
        const originalContent = content;
        
        // Strategy 1: Try direct parse
        try {
            return JSON.parse(content);
        } catch (e) {
            logger.info('[Odyssey Service] Strategy 1 (Direct parse) failed', {
                error: e instanceof Error ? e.message : 'Unknown',
                errorPosition: e instanceof SyntaxError && 'message' in e ? e.message : undefined
            });
        }

        // Strategy 2: Remove markdown code blocks
        let cleaned = content.trim();
        if (cleaned.includes('```')) {
            const codeBlockMatch = cleaned.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
            if (codeBlockMatch) {
                cleaned = codeBlockMatch[1].trim();
                try {
                    return JSON.parse(cleaned);
                } catch (e) {
                    logger.info('[Odyssey Service] Strategy 2a (Code block extraction) failed', {
                        error: e instanceof Error ? e.message : 'Unknown'
                    });
                }
            } else {
                cleaned = cleaned.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();
                try {
                    return JSON.parse(cleaned);
                } catch (e) {
                    logger.info('[Odyssey Service] Strategy 2b (Code block removal) failed', {
                        error: e instanceof Error ? e.message : 'Unknown'
                    });
                }
            }
        }

        // Strategy 3: Extract JSON object/array (find the outermost braces)
        const jsonMatch = cleaned.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
        if (jsonMatch) {
            cleaned = jsonMatch[0];
            try {
                return JSON.parse(cleaned);
            } catch (e) {
                logger.info('[Odyssey Service] Strategy 3 (JSON extraction) failed', {
                    error: e instanceof Error ? e.message : 'Unknown',
                    extractedLength: cleaned.length
                });
            }
        }

        // Strategy 4: Apply repair function to extracted JSON
        try {
            const repaired = this.repairJSON(cleaned);
            logger.info('[Odyssey Service] Strategy 4 (Repair) attempting parse', {
                originalLength: cleaned.length,
                repairedLength: repaired.length,
                repairedStart: repaired.substring(0, 200)
            });
            console.log('[Strategy 4] Repaired content preview:', repaired.substring(0, 300));
            return JSON.parse(repaired);
        } catch (e) {
            const errorMsg = e instanceof Error ? e.message : 'Unknown';
            logger.info('[Odyssey Service] Strategy 4 (Repair) failed', {
                error: errorMsg,
                errorDetails: e instanceof SyntaxError ? e.message : undefined
            });
            console.error('[Strategy 4] Parse failed:', errorMsg);
        }

        // Strategy 5: Try repair on original content (in case extraction made it worse)
        try {
            const repaired = this.repairJSON(originalContent);
            logger.info('[Odyssey Service] Strategy 5 (Repair original) attempting parse', {
                repairedStart: repaired.substring(0, 200),
                repairedEnd: repaired.substring(Math.max(0, repaired.length - 200))
            });
            console.log('[Strategy 5] Repaired content preview:', repaired.substring(0, 300));
            return JSON.parse(repaired);
        } catch (e) {
            const errorMsg = e instanceof Error ? e.message : 'Unknown';
            logger.info('[Odyssey Service] Strategy 5 (Repair original) failed', {
                error: errorMsg,
                errorDetails: e instanceof SyntaxError ? e.message : undefined
            });
            console.error('[Strategy 5] Parse failed:', errorMsg);
        }

        // Strategy 6: Aggressive extraction - find first { to last }
        try {
            const firstBrace = originalContent.indexOf('{');
            const lastBrace = originalContent.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
                const extracted = originalContent.substring(firstBrace, lastBrace + 1);
                const repaired = this.repairJSON(extracted);
                logger.info('[Odyssey Service] Strategy 6 (Aggressive extraction) attempting parse', {
                    extractedLength: extracted.length,
                    repairedLength: repaired.length
                });
                return JSON.parse(repaired);
            }
        } catch (e) {
            logger.info('[Odyssey Service] Strategy 6 (Aggressive extraction) failed', {
                error: e instanceof Error ? e.message : 'Unknown',
                errorDetails: e instanceof SyntaxError ? e.message : undefined
            });
        }

        // All strategies failed - log detailed information
        const debugInfo = {
            error: 'Unable to parse JSON after 6 strategies',
            contentLength: originalContent.length,
            contentStart: originalContent.substring(0, 500),
            contentMiddle: originalContent.substring(
                Math.max(0, Math.floor(originalContent.length / 2) - 250),
                Math.min(originalContent.length, Math.floor(originalContent.length / 2) + 250)
            ),
            contentEnd: originalContent.substring(Math.max(0, originalContent.length - 500)),
            hasCodeBlocks: originalContent.includes('```'),
            hasBraces: originalContent.includes('{') && originalContent.includes('}'),
            firstBraceIndex: originalContent.indexOf('{'),
            lastBraceIndex: originalContent.lastIndexOf('}'),
            fullContent: originalContent // Log the complete content for debugging
        };
        
        logger.error('[Odyssey Service] All repair strategies failed', debugInfo);
        
        // Also log to console for immediate visibility
        console.error('\n=== GEMINI RESPONSE DEBUG ===');
        console.error('Content Length:', originalContent.length);
        console.error('Has Braces:', debugInfo.hasBraces);
        console.error('First 500 chars:', originalContent.substring(0, 500));
        console.error('Last 500 chars:', originalContent.substring(Math.max(0, originalContent.length - 500)));
        console.error('=== END DEBUG ===\n');
        
        throw new Error('Failed to parse JSON after all repair attempts');
    }

    async startOrResumeJourney(studentProfileId: string, subjectName: string) {
        // 1. Check if student already has progress for this subject
        let progress = await this.progressRepo.findOne({
            where: { studentProfileId, subjectName },
            relations: ["currentQuestPath"]
        });

        if (progress) return progress;

        // 2. Check if a world already exists for this subject name
        let paths = await this.questPathRepo.findBySubject(subjectName);

        // 3. Fallback: Generate a world using the Default Template if it doesn't exist
        if (paths.length === 0) {
            paths = await this.generateProceduralWorld(subjectName);
        }

        // 4. Initialize progress at Chapter 1
        const newProgress = this.progressRepo.create({
            studentProfileId,
            subjectName,
            currentQuestPathId: paths[0].id,
            status: 'EXPLORING'
        });

        const savedProgress = await this.progressRepo.save(newProgress);
        
        // 5. Load the relation before returning
        return await this.progressRepo.findOne({
            where: { id: savedProgress.id },
            relations: ["currentQuestPath"]
        });
    }

    private async generateProceduralWorld(subjectName: string) {
        const templates = await this.questPathRepo.getDefaultTemplate();
        
        // Use AI to generate chapter titles matching the theme
        const prompt = `Create 5 chapter titles for a student studying "${subjectName}". 
                        Format: title1, title2, title3, title4, title5. Keep them adventurous!`;
        
        const aiResponse = await aiOrchestrationService.getAIResponse(prompt, 256); // Short response, 256 tokens is enough
        const cleanedContent = aiResponse.content.includes(':') 
            ? aiResponse.content.split(':').pop()! 
            : aiResponse.content;

        const titles = cleanedContent.split(',').map(s => s.trim()).filter(Boolean);

        // Get random biomes for each chapter (no repetition)
        const randomBiomes = this.getRandomBiomes(templates.length);

        const generatedPaths = [];
        for (let i = 0; i < templates.length; i++) {
            const path = await this.questPathRepo.savePath({
                subjectName,
                chapterName: titles[i] || `Mastering ${subjectName} Part ${i+1}`,
                biomeType: randomBiomes[i], // Use random biome instead of template biome
                order: i + 1,
                isTemplate: 0
            });
            generatedPaths.push(path);
        }
        return generatedPaths;
    }

    async generateBossForChapter(progressId: string) {
        const progress = await this.progressRepo.findOne({
            where: { id: progressId },
            relations: ["currentQuestPath"]
        });

        if (!progress) throw new Error("Progress not found");

        // Check if boss already exists for this path
        if (progress.currentQuestPath.bossData) {
            return progress.currentQuestPath.bossData;
        }

        const subject = progress.subjectName;
        const biome = progress.currentQuestPath.biomeType;

        // The Prompt: Weaving Subject + Theme
        const prompt = `You are a JSON generator. Create a boss character for an educational RPG game.

Subject: ${subject}
Theme: ${biome}

CRITICAL INSTRUCTIONS:
1. Output ONLY valid JSON
2. NO markdown formatting
3. NO code blocks
4. NO explanations
5. NO extra text before or after the JSON

Required JSON structure:
{
  "name": "Boss name (max 30 characters)",
  "lore": "Background story (2 sentences, max 100 words)",
  "introLine": "Threatening greeting (max 15 words)",
  "appearance": "Visual description (max 50 words)"
}

Example valid response:
{"name":"The Cyber Overlord","lore":"A digital entity born from corrupted data. It guards the final gateway to knowledge mastery.","introLine":"Your journey ends here, student!","appearance":"A towering holographic figure with glowing red eyes and circuit patterns"}

Generate the boss JSON now:`;

        const aiResponse = await aiOrchestrationService.getAIResponse(prompt, 512); // Boss data is small, 512 tokens is enough
        
        // Parse and save with error recovery
        try {
            // Log the raw response for debugging
            logger.info('[Odyssey Service] Raw Boss AI response', { 
                contentPreview: aiResponse.content.substring(0, 200),
                fullLength: aiResponse.content.length 
            });
            
            // Use the enhanced extraction and repair function
            const bossData = this.extractAndRepairJSON(aiResponse.content);
            
            logger.info('[Odyssey Service] Boss JSON parsed successfully');
            
            // Validate the structure
            if (!bossData.name || !bossData.lore || !bossData.introLine) {
                throw new Error('Invalid boss structure: missing required fields (name, lore, or introLine)');
            }
            
            // Ensure appearance field exists (optional but recommended)
            if (!bossData.appearance) {
                bossData.appearance = `A formidable ${biome} guardian`;
            }
            
            progress.currentQuestPath.bossData = bossData;
            
            // Fixed: Now this.pathRepo is properly defined and accessible
            await this.pathRepo.save(progress.currentQuestPath);
            
            logger.info('[Odyssey Service] Boss generated successfully', {
                progressId,
                bossName: bossData.name
            });
            
            return bossData;
        } catch (error) {
            logger.error('[Odyssey Service] Failed to parse Boss JSON', { 
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined,
                rawContent: aiResponse.content.substring(0, 500)
            });
            
            // Return a fallback boss if parsing fails
            const fallbackBoss = {
                name: `${biome} Guardian`,
                lore: `A powerful entity that tests students' mastery of ${subject}. Only those who have proven their knowledge may pass.`,
                introLine: `Face me and prove your worth!`,
                appearance: `A formidable guardian of the ${biome} realm`
            };
            
            logger.info('[Odyssey Service] Using fallback boss due to parsing error', {
                fallbackBoss
            });
            
            progress.currentQuestPath.bossData = fallbackBoss;
            await this.pathRepo.save(progress.currentQuestPath);
            
            return fallbackBoss;
        }
    }

    /**
     * GET all active subject journeys for a student
     */
    async getAllMyProgress(studentProfileId: string) {
        const progressList = await this.progressRepo.find({
            where: { studentProfileId },
            order: { updatedAt: "DESC" }
        });
        
        // Manually load currentQuestPath for each progress to avoid caching issues
        for (const progress of progressList) {
            if (progress.currentQuestPathId) {
                const questPath = await this.pathRepo.findOne({
                    where: { id: progress.currentQuestPathId }
                });
                if (questPath) {
                    progress.currentQuestPath = questPath;
                }
            }
        }
        
        return progressList;
    }

    /**
     * Generate a Chapter Quest (Lesson + Quiz)
     * Uses AI to create educational content based on chapter and subject
     */
    async generateChapterQuest(progressId: string) {
        const progress = await this.progressRepo.findOne({
            where: { id: progressId },
            relations: ["currentQuestPath"]
        });

        if (!progress) throw new Error("Progress not found");

        const chapter = progress.currentQuestPath;
        const subject = progress.subjectName;
        const biome = chapter.biomeType;

        // AI Prompt for Quest Generation
        const prompt = `You are creating an educational RPG quest for a student learning "${subject}".

Chapter: "${chapter.chapterName}"
Theme/Biome: ${biome}
Chapter Number: ${chapter.order} of 5

IMPORTANT: Respond with ONLY a valid JSON object. No explanations, no markdown, no extra text.

Generate a JSON object with this EXACT structure:
{
  "storyIntro": "A 2-3 sentence narrative introduction that fits the ${biome} theme and introduces the learning topic in an adventurous way (max 50 words)",
  "lesson": "A clear, concise explanation of the key concept from '${chapter.chapterName}' (150-200 words, educational but engaging)",
  "questions": [
    {
      "question": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Why this answer is correct (1 sentence)"
    }
  ]
}

Requirements:
- Create exactly 4 multiple-choice questions
- Questions should test understanding of the lesson content
- Make questions progressively harder
- Keep the ${biome} theme in the storyIntro
- Use clear, student-friendly language
- correctAnswer is the index (0-3) of the correct option
- Each question must have exactly 4 options
- Ensure all JSON strings are properly escaped

RESPOND WITH ONLY THE JSON OBJECT, NOTHING ELSE:`;


        const aiResponse = await aiOrchestrationService.getAIResponse(prompt, 3000); // Quest needs lesson + 4 questions, need more tokens
        
        try {
            // Log the raw response for debugging
            logger.info('[Odyssey Service] Raw AI response', { 
                contentLength: aiResponse.content.length,
                contentStart: aiResponse.content.substring(0, 300),
                contentEnd: aiResponse.content.substring(Math.max(0, aiResponse.content.length - 300))
            });
            
            // Use the enhanced extraction and repair function
            const questData = this.extractAndRepairJSON(aiResponse.content);
            
            // Validate the structure
            if (!questData.storyIntro || !questData.lesson || !Array.isArray(questData.questions)) {
                throw new Error('Invalid quest structure: missing required fields');
            }
            
            if (questData.questions.length === 0) {
                throw new Error('Invalid quest structure: no questions generated');
            }
            
            // Validate each question
            for (let i = 0; i < questData.questions.length; i++) {
                const q = questData.questions[i];
                if (!q.question || !Array.isArray(q.options) || q.options.length !== 4 || 
                    typeof q.correctAnswer !== 'number' || !q.explanation) {
                    throw new Error(`Invalid question structure at index ${i}`);
                }
            }
            
            logger.info('[Odyssey Service] Chapter quest generated', {
                progressId,
                chapter: chapter.chapterName,
                questionsCount: questData.questions?.length
            });
            
            return questData;
        } catch (error) {
            logger.error('[Odyssey Service] Failed to parse Quest JSON', { 
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined,
                fullContent: aiResponse.content // Log full content on error
            });
            throw new Error("Failed to generate chapter quest. Please try again.");
        }
    }

    /**
     * Complete a chapter and update progress
     * Awards XP and advances to next chapter or sets BOSS_READY status
     * Requires 70% score to pass
     */
    async completeChapter(progressId: string, score: number) {
        const progress = await this.progressRepo.findOne({
            where: { id: progressId },
            relations: ["currentQuestPath"]
        });

        if (!progress) throw new Error("Progress not found");

        const currentChapter = progress.currentQuestPath;
        
        // Calculate percentage (assuming 4 questions)
        const totalQuestions = 4;
        const percentage = (score / totalQuestions) * 100;
        const passed = percentage >= 70;
        
        // Award XP based on score (25 XP per correct answer)
        const xpGained = score * 25;
        progress.experiencePoints += xpGained;

        let nextChapter = null;
        let message = '';

        if (passed) {
            // Check if this is the 5th (final) chapter
            if (currentChapter.order === 5) {
                progress.status = 'BOSS_READY';
                message = 'Chapter completed! Boss battle unlocked!';
                logger.info('[Odyssey Service] Student ready for boss battle', {
                    progressId,
                    totalXP: progress.experiencePoints
                });
            } else {
                // Find the next chapter
                const allChapters = await this.questPathRepo.findBySubject(progress.subjectName);
                logger.info('[Odyssey Service] All chapters found', {
                    subjectName: progress.subjectName,
                    chaptersCount: allChapters.length,
                    currentOrder: currentChapter.order
                });
                
                nextChapter = allChapters.find(ch => ch.order === currentChapter.order + 1);
                
                if (nextChapter) {
                    logger.info('[Odyssey Service] Next chapter found', {
                        nextChapterId: nextChapter.id,
                        nextChapterName: nextChapter.chapterName,
                        nextChapterOrder: nextChapter.order
                    });
                    
                    // Use explicit update query to ensure database is updated
                    await this.progressRepo.update(
                        { id: progressId },
                        { 
                            currentQuestPathId: nextChapter.id,
                            experiencePoints: progress.experiencePoints,
                            updatedAt: new Date()
                        }
                    );
                    
                    progress.currentQuestPathId = nextChapter.id;
                    message = `Chapter completed! Next chapter unlocked: ${nextChapter.chapterName}`;
                    
                    logger.info('[Odyssey Service] Advanced to next chapter', {
                        progressId,
                        oldChapterId: currentChapter.id,
                        newChapterId: nextChapter.id,
                        nextChapter: nextChapter.chapterName
                    });
                } else {
                    logger.error('[Odyssey Service] Next chapter not found!', {
                        currentOrder: currentChapter.order,
                        expectedOrder: currentChapter.order + 1,
                        availableChapters: allChapters.map(ch => ({ order: ch.order, name: ch.chapterName }))
                    });
                }
            }
        } else {
            message = 'You need 70% or higher to unlock the next chapter. Try again!';
            logger.info('[Odyssey Service] Chapter not passed', {
                progressId,
                score,
                percentage
            });
        }

        // Save XP regardless of pass/fail
        await this.progressRepo.update(
            { id: progressId },
            { 
                experiencePoints: progress.experiencePoints,
                status: progress.status,
                updatedAt: new Date()
            }
        );
        
        logger.info('[Odyssey Service] Progress saved', {
            progressId,
            currentQuestPathId: progress.currentQuestPathId,
            status: progress.status
        });
        
        // Verify the database was actually updated
        const dbCheck = await this.progressRepo.query(
            'SELECT currentQuestPathId FROM student_odyssey_progress WHERE id = ?',
            [progressId]
        );
        logger.info('[Odyssey Service] Database verification', {
            dbCurrentQuestPathId: dbCheck[0]?.currentQuestPathId,
            expectedCurrentQuestPathId: progress.currentQuestPathId,
            match: dbCheck[0]?.currentQuestPathId === progress.currentQuestPathId
        });
        
        // Manually load the new quest path to ensure we get fresh data
        let updatedProgress = await this.progressRepo.findOne({
            where: { id: progressId }
        });
        
        logger.info('[Odyssey Service] Progress reloaded from DB', {
            progressId,
            currentQuestPathId: updatedProgress?.currentQuestPathId
        });
        
        if (updatedProgress && updatedProgress.currentQuestPathId) {
            const currentPath = await this.pathRepo.findOne({
                where: { id: updatedProgress.currentQuestPathId }
            });
            
            logger.info('[Odyssey Service] Quest path loaded', {
                questPathId: currentPath?.id,
                questPathOrder: currentPath?.order,
                questPathName: currentPath?.chapterName
            });
            
            if (currentPath) {
                updatedProgress.currentQuestPath = currentPath;
            }
        }
        
        logger.info('[Odyssey Service] Final progress state', {
            progressId,
            currentQuestPathId: updatedProgress?.currentQuestPathId,
            currentQuestPathOrder: updatedProgress?.currentQuestPath?.order,
            currentQuestPathName: updatedProgress?.currentQuestPath?.chapterName
        });
        
        return {
            xpGained,
            totalXP: progress.experiencePoints,
            status: progress.status,
            passed,
            percentage,
            message,
            nextChapter: passed && progress.status === 'EXPLORING' ? updatedProgress?.currentQuestPath : null,
            currentProgress: updatedProgress
        };
    }

    /**
     * Generate Boss Battle Quest (harder questions for final challenge)
     */
    async generateBossQuest(progressId: string) {
        const progress = await this.progressRepo.findOne({
            where: { id: progressId },
            relations: ["currentQuestPath"]
        });

        if (!progress) throw new Error("Progress not found");
        if (progress.status !== 'BOSS_READY') {
            throw new Error("Boss battle not available yet");
        }

        const subject = progress.subjectName;
        const biome = progress.currentQuestPath.biomeType;
        const bossData = progress.currentQuestPath.bossData;

        // AI Prompt for Boss Quest Generation
        const prompt = `You are creating a FINAL BOSS BATTLE quiz for a student who has completed all 5 chapters of "${subject}".

Boss: ${bossData?.name || 'The Final Guardian'}
Theme: ${biome}

CRITICAL: You MUST respond with ONLY a valid JSON object. No markdown, no code blocks, no explanations.

Generate a JSON object with this EXACT structure:
{
  "storyIntro": "An epic 2-3 sentence introduction for the final battle (max 60 words)",
  "lesson": "A brief 2-3 sentence review summarizing the key concepts from ${subject} (max 80 words, keep it SHORT and motivational)",
  "questions": [
    {
      "question": "Question text here",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Why this answer is correct (1 sentence)"
    }
  ]
}

Requirements:
- storyIntro: Epic battle introduction with ${biome} theme (2-3 sentences, max 60 words)
- lesson: BRIEF summary of ${subject} concepts (2-3 sentences, max 80 words) - DO NOT list chapters, just give an encouraging overview
- Create exactly 5 multiple-choice questions
- Questions should be HARDER and test comprehensive understanding
- Cover concepts from ALL 5 chapters
- Mix difficulty levels (2 medium, 3 hard)
- Use clear, student-friendly language
- correctAnswer is the index (0-3) of the correct option
- Each question must have exactly 4 options
- Ensure all JSON strings are properly escaped (use \\n for newlines, \\" for quotes)

EXAMPLE lesson format (keep it this short):
"You've mastered the fundamentals of ${subject}, from basic concepts to advanced applications. Now it's time to prove your comprehensive understanding in this ultimate challenge. Show what you've learned!"

RESPOND WITH ONLY THE JSON OBJECT. START WITH { AND END WITH }:`;

        try {
            const aiResponse = await aiOrchestrationService.getAIResponse(prompt, 4096); // Boss quest has 5 questions + lesson, needs substantial tokens (increased from 3500)
            
            // Log the raw response for debugging
            logger.info('[Odyssey Service] Raw Boss Quest AI response', { 
                contentLength: aiResponse.content.length,
                contentStart: aiResponse.content.substring(0, 100),
                contentEnd: aiResponse.content.substring(Math.max(0, aiResponse.content.length - 100))
            });
            
            // Use the enhanced extraction and repair function
            const questData = this.extractAndRepairJSON(aiResponse.content);
            
            logger.info('[Odyssey Service] Boss Quest JSON parsed successfully');
            
            // Validate the structure
            if (!questData.storyIntro || !questData.lesson || !Array.isArray(questData.questions)) {
                logger.error('[Odyssey Service] Invalid boss quest structure', {
                    hasStoryIntro: !!questData.storyIntro,
                    hasLesson: !!questData.lesson,
                    hasQuestions: !!questData.questions,
                    isQuestionsArray: Array.isArray(questData.questions)
                });
                throw new Error('Invalid boss quest structure: missing required fields');
            }
            
            if (questData.questions.length === 0) {
                throw new Error('Invalid boss quest structure: no questions generated');
            }
            
            // Validate each question
            for (let i = 0; i < questData.questions.length; i++) {
                const q = questData.questions[i];
                if (!q.question || !Array.isArray(q.options) || q.options.length !== 4 || 
                    typeof q.correctAnswer !== 'number' || !q.explanation) {
                    logger.error('[Odyssey Service] Invalid question structure', {
                        questionIndex: i,
                        hasQuestion: !!q.question,
                        hasOptions: !!q.options,
                        optionsLength: q.options?.length,
                        hasCorrectAnswer: typeof q.correctAnswer === 'number',
                        hasExplanation: !!q.explanation
                    });
                    throw new Error(`Invalid question structure at index ${i}`);
                }
            }
            
            logger.info('[Odyssey Service] Boss quest generated successfully', {
                progressId,
                questionsCount: questData.questions.length,
                storyIntroLength: questData.storyIntro.length,
                lessonLength: questData.lesson.length
            });
            
            return questData;
        } catch (error) {
            logger.error('[Odyssey Service] Failed to generate Boss Quest', { 
                progressId,
                error: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined
            });
            throw new Error("Failed to generate boss battle quest. Please try again.");
        }
    }

    /**
     * Complete the boss battle and finish the world
     */
    async completeBossBattle(progressId: string, score: number) {
        const progress = await this.progressRepo.findOne({
            where: { id: progressId },
            relations: ["currentQuestPath"]
        });

        if (!progress) throw new Error("Progress not found");
        if (progress.status !== 'BOSS_READY') {
            throw new Error("Boss battle not available yet");
        }

        // Award bonus XP for boss completion
        const totalQuestions = 5; // Boss battles have 5 questions
        const percentage = (score / totalQuestions) * 100;
        const passed = percentage >= 60; // Boss battles are harder, 60% to pass
        
        const xpGained = score * 200; // 200 XP per correct answer for boss!
        progress.experiencePoints += xpGained;
        
        let message = '';
        if (passed) {
            progress.status = 'COMPLETED';
            message = '🎉 Congratulations! You have conquered the boss and completed this world!';
        } else {
            // Boss battle can be retried
            message = '💪 The boss is tough! Keep trying - you need 60% to complete the world.';
        }

        await this.progressRepo.save(progress);

        logger.info('[Odyssey Service] Boss battle completed', {
            progressId,
            subject: progress.subjectName,
            score,
            percentage,
            passed,
            finalXP: progress.experiencePoints
        });

        return {
            xpGained,
            totalXP: progress.experiencePoints,
            status: progress.status,
            passed,
            percentage,
            message,
            worldCompleted: passed
        };
    }
}

export default new OdysseyService();