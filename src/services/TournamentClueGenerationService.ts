import aiOrchestrationService from './AIOrchestrationService';
import logger from '../utils/logger';

export interface TournamentClue {
    question: string;
    correctAnswer: string;
    hint: string;
    category: string;
}

export class TournamentClueGenerationService {
    private readonly MAX_RETRIES = 3; // Self-retry before AI orchestration fallback
    private readonly BATCH_SIZE = 5; // Generate 5 clues at a time
    private readonly RETRY_DELAY_MS = 1000; // 1 second delay between retries

    /**
     * Generate a single clue using AI with retry mechanism
     */
    private async generateClueWithRetry(attempt: number = 1): Promise<TournamentClue> {
        const categories = ['General Knowledge', 'Basic Mathematics', 'History', 'Science', 'Logical Reasoning'];
        const category = categories[Math.floor(Math.random() * categories.length)];

        const prompt = `Generate a single medium-difficulty trivia question for a tournament game.

Category: ${category}

Requirements:
- Question should be clear and concise (1-2 sentences max)
- Answer should be SHORT (1-3 words or a number)
- Include a helpful hint
- Difficulty: Medium (not too easy, not too hard)
- Suitable for college students

Format your response EXACTLY as JSON:
{
  "question": "Your question here?",
  "correctAnswer": "Short answer",
  "hint": "Helpful hint",
  "category": "${category}"
}

Examples:
- GK: "What is the capital of France?" → "Paris"
- Maths: "What is 15% of 200?" → "30"
- History: "In which year did World War II end?" → "1945"
- Science: "What is the chemical symbol for gold?" → "Au"
- Logic: "If all roses are flowers and some flowers fade quickly, can we conclude all roses fade quickly?" → "No"

Generate ONE question now:`;

        try {
            // logger.info(`[TournamentClueGeneration] Attempt ${attempt}/${this.MAX_RETRIES} for category: ${category}`);
            
            // AI Orchestration Service handles model fallback automatically
            const response = await aiOrchestrationService.getAIResponse(prompt, 512);
            
            // Parse JSON response
            const jsonMatch = response.content.match(/\{[\s\S]*\}/);
            if (!jsonMatch) {
                throw new Error('Failed to parse AI response as JSON');
            }

            const clue = JSON.parse(jsonMatch[0]) as TournamentClue;
            
            // Validate required fields
            if (!clue.question || !clue.correctAnswer || !clue.hint) {
                throw new Error('AI response missing required fields');
            }

            // logger.info(`[TournamentClueGeneration] ✓ Successfully generated clue for ${category}`);
            return clue;

        } catch (error: any) {
            logger.warn(`[TournamentClueGeneration] Attempt ${attempt} failed: ${error.message}`);
            
            // Self-retry mechanism (before AI orchestration fallback)
            if (attempt < this.MAX_RETRIES) {
                logger.info(`[TournamentClueGeneration] Retrying in ${this.RETRY_DELAY_MS}ms...`);
                await this.delay(this.RETRY_DELAY_MS);
                return this.generateClueWithRetry(attempt + 1);
            }
            
            // After MAX_RETRIES, throw error to trigger fallback
            logger.error(`[TournamentClueGeneration] All ${this.MAX_RETRIES} attempts failed for category: ${category}`);
            throw error;
        }
    }

    /**
     * Generate a single clue (public method with fallback)
     */
    async generateClue(): Promise<TournamentClue> {
        try {
            // Try with retry mechanism (AI orchestration handles model fallback)
            return await this.generateClueWithRetry();
        } catch (error: any) {
            // Final fallback to static clue
            logger.error(`[TournamentClueGeneration] All retries exhausted, using fallback clue`);
            const categories = ['General Knowledge', 'Basic Mathematics', 'History', 'Science', 'Logical Reasoning'];
            const category = categories[Math.floor(Math.random() * categories.length)];
            return this.getFallbackClue(category);
        }
    }

    /**
     * Generate multiple clues in batches with robust error handling
     */
    async generateClues(count: number): Promise<TournamentClue[]> {
        const clues: TournamentClue[] = [];
        const totalBatches = Math.ceil(count / this.BATCH_SIZE);
        
        //logger.info(`[TournamentClueGeneration] 🎯 Starting generation of ${count} clues in ${totalBatches} batches`);
        
        for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
            const batchStart = batchIndex * this.BATCH_SIZE;
            const batchEnd = Math.min(batchStart + this.BATCH_SIZE, count);
            const batchSize = batchEnd - batchStart;
            
            //logger.info(`[TournamentClueGeneration] 📦 Batch ${batchIndex + 1}/${totalBatches}: Generating ${batchSize} clues...`);
            
            try {
                // Generate clues in parallel within batch
                const batchPromises = Array(batchSize)
                    .fill(null)
                    .map(() => this.generateClue());
                
                const batchResults = await Promise.allSettled(batchPromises);
                
                // Process results
                let successCount = 0;
                let failureCount = 0;
                
                batchResults.forEach((result, index) => {
                    if (result.status === 'fulfilled') {
                        clues.push(result.value);
                        successCount++;
                    } else {
                        failureCount++;
                        logger.warn(`[TournamentClueGeneration] Clue ${batchStart + index + 1} failed: ${result.reason?.message}`);
                        // Add fallback clue for failed generation
                        const categories = ['General Knowledge', 'Basic Mathematics', 'History', 'Science', 'Logical Reasoning'];
                        const category = categories[(batchStart + index) % categories.length];
                        clues.push(this.getFallbackClue(category));
                    }
                });
                
                //logger.info(`[TournamentClueGeneration] ✓ Batch ${batchIndex + 1} complete: ${successCount} success, ${failureCount} fallback (Total: ${clues.length}/${count})`);
                
                // Small delay between batches to avoid overwhelming the AI service
                if (batchIndex < totalBatches - 1) {
                    await this.delay(500);
                }
                
            } catch (error: any) {
                logger.error(`[TournamentClueGeneration] ❌ Batch ${batchIndex + 1} failed completely: ${error.message}`);
                
                // Fill remaining batch with fallback clues
                for (let i = 0; i < batchSize; i++) {
                    const categories = ['General Knowledge', 'Basic Mathematics', 'History', 'Science', 'Logical Reasoning'];
                    const category = categories[(batchStart + i) % categories.length];
                    clues.push(this.getFallbackClue(category));
                }
                
                logger.info(`[TournamentClueGeneration] Added ${batchSize} fallback clues for failed batch`);
            }
        }

        // Ensure we have exactly the requested number of clues
        while (clues.length < count) {
            const categories = ['General Knowledge', 'Basic Mathematics', 'History', 'Science', 'Logical Reasoning'];
            const category = categories[clues.length % categories.length];
            clues.push(this.getFallbackClue(category));
            logger.warn(`[TournamentClueGeneration] Added fallback clue to reach target count`);
        }

        // Trim if we somehow got more than requested
        if (clues.length > count) {
            clues.splice(count);
        }

        const aiGeneratedCount = clues.filter(c => !this.isFallbackClue(c)).length;
        const fallbackCount = count - aiGeneratedCount;
        
        logger.info(`[TournamentClueGeneration] 🎉 Generation complete: ${aiGeneratedCount} AI-generated, ${fallbackCount} fallback, ${clues.length} total`);
        
        return clues;
    }

    /**
     * Check if a clue is a fallback clue
     */
    private isFallbackClue(clue: TournamentClue): boolean {
        const fallbackQuestions = [
            'What is the largest ocean on Earth?',
            'How many continents are there?',
            'What is the currency of Japan?',
            'What is 12 × 8?',
            'What is the square root of 144?',
            'What is 25% of 80?',
            'Who was the first President of the United States?',
            'In which year did India gain independence?',
            'Who painted the Mona Lisa?',
            'What is the chemical formula for water?',
            'What planet is known as the Red Planet?',
            'What is the speed of light in vacuum (in km/s)?',
            'If A > B and B > C, is A > C?',
            'What comes next: 2, 4, 8, 16, __?',
            'If all cats are animals, are all animals cats?'
        ];
        return fallbackQuestions.includes(clue.question);
    }

    /**
     * Delay helper for retry mechanism
     */
    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Fallback clues if AI generation fails
     */
    private getFallbackClue(category: string): TournamentClue {
        const fallbacks: Record<string, TournamentClue[]> = {
            'General Knowledge': [
                { question: 'What is the largest ocean on Earth?', correctAnswer: 'Pacific', hint: 'It borders Asia and the Americas', category: 'General Knowledge' },
                { question: 'How many continents are there?', correctAnswer: '7', hint: 'Count them all', category: 'General Knowledge' },
                { question: 'What is the currency of Japan?', correctAnswer: 'Yen', hint: 'Starts with Y', category: 'General Knowledge' }
            ],
            'Basic Mathematics': [
                { question: 'What is 12 × 8?', correctAnswer: '96', hint: 'Think of 12 × 10 - 24', category: 'Basic Mathematics' },
                { question: 'What is the square root of 144?', correctAnswer: '12', hint: '12 × 12 = ?', category: 'Basic Mathematics' },
                { question: 'What is 25% of 80?', correctAnswer: '20', hint: 'Quarter of 80', category: 'Basic Mathematics' }
            ],
            'History': [
                { question: 'Who was the first President of the United States?', correctAnswer: 'Washington', hint: 'George ___', category: 'History' },
                { question: 'In which year did India gain independence?', correctAnswer: '1947', hint: '19__', category: 'History' },
                { question: 'Who painted the Mona Lisa?', correctAnswer: 'Da Vinci', hint: 'Leonardo ___', category: 'History' }
            ],
            'Science': [
                { question: 'What is the chemical formula for water?', correctAnswer: 'H2O', hint: 'Hydrogen and Oxygen', category: 'Science' },
                { question: 'What planet is known as the Red Planet?', correctAnswer: 'Mars', hint: 'Fourth from the Sun', category: 'Science' },
                { question: 'What is the speed of light in vacuum (in km/s)?', correctAnswer: '300000', hint: '3 × 10^5', category: 'Science' }
            ],
            'Logical Reasoning': [
                { question: 'If A > B and B > C, is A > C?', correctAnswer: 'Yes', hint: 'Transitive property', category: 'Logical Reasoning' },
                { question: 'What comes next: 2, 4, 8, 16, __?', correctAnswer: '32', hint: 'Each number doubles', category: 'Logical Reasoning' },
                { question: 'If all cats are animals, are all animals cats?', correctAnswer: 'No', hint: 'Think about dogs', category: 'Logical Reasoning' }
            ]
        };

        const categoryClues = fallbacks[category] || fallbacks['General Knowledge'];
        return categoryClues[Math.floor(Math.random() * categoryClues.length)];
    }
}

export default new TournamentClueGenerationService();
