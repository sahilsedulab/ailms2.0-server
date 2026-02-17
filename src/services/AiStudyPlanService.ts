import aiOrchestrationService from './AIOrchestrationService';
import logger from '../utils/logger';
import { StudyPlanDifficulty } from '../entities/StudyPlan';
import { trackTokens, AI_FEATURES } from '../utils/tokenTracking';

export interface SubjectInfo {
    id: string;
    code: string;
    name: string;
    credits: number;
}

export interface StudyPlanRequest {
    subjects: SubjectInfo[];
    year: number;
    semester: string;
    departmentName: string;
    startDate: string;
    endDate: string;
    difficulty: StudyPlanDifficulty;
    studyHoursPerDay?: number;
    userId?: string;
    userType?: 'STUDENT' | 'FACULTY';
}

export interface GeneratedStudyPlan {
    dailySchedule: any[];
    weeklyGoals: any[];
    studyTips: any;
    examPreparationStrategy: any;
    totalWeeks: number;
}

export class AiStudyPlanService {
    constructor() {
        logger.info(`[AiStudyPlanService] Initialized with AIOrchestrationService (automatic provider selection and fallback)`);
    }

    /**
     * Generate a comprehensive study plan using AI
     */
    public async generateStudyPlan(request: StudyPlanRequest): Promise<{
        plan: GeneratedStudyPlan;
        generatedBy: string;
        model: string;
        generationTimeMs: number;
    }> {
        const prompt = this.buildPrompt(request);

        try {
            logger.info(`[AiStudyPlanService] Generating study plan for ${request.departmentName} Year ${request.year} Sem ${request.semester}`);
            const startTime = Date.now();
            const response = await aiOrchestrationService.getAIResponse(prompt, 4096);
            
            // Track token usage if user information is provided
            if (request.userId && request.userType && response.tokensUsed) {
                await trackTokens(request.userId, request.userType, AI_FEATURES.STUDY_PLAN, response.tokensUsed);
            }
            
            const plan = this.parseAIResponse(response.content, request);
            const generationTimeMs = Date.now() - startTime;
            
            return {
                plan,
                generatedBy: 'ai-orchestration',
                model: 'auto-selected',
                generationTimeMs
            };
        } catch (aiError) {
            logger.warn(`[AiStudyPlanService] AI generation failed. Using template-based fallback.`);
            
            // Template-based fallback when AI services fail
            const startTime = Date.now();
            const plan = this.generateTemplatePlan(request);
            const generationTimeMs = Date.now() - startTime;
            
            return {
                plan,
                generatedBy: 'template',
                model: 'rule-based',
                generationTimeMs
            };
        }
    }

    /**
     * Build the prompt for AI generation
     */
    private buildPrompt(request: StudyPlanRequest): string {
        const { subjects, year, semester, departmentName, startDate, endDate, difficulty, studyHoursPerDay = 6 } = request;
        
        const subjectsList = subjects.map(s => `- ${s.name} (${s.code}) - ${s.credits} credits`).join('\n');
        
        const difficultyMap = {
            [StudyPlanDifficulty.EASY]: '4-5 hours per day',
            [StudyPlanDifficulty.MODERATE]: '6-7 hours per day',
            [StudyPlanDifficulty.INTENSIVE]: '8-10 hours per day'
        };

        return `Create a study plan in JSON format.

Context:
- Department: ${departmentName}, Year: ${year}, Semester: ${semester}
- Period: ${startDate} to ${endDate}
- Difficulty: ${difficulty} (${difficultyMap[difficulty]})
- Study Hours: ${studyHoursPerDay} hours/day

Subjects:
${subjectsList}

Generate JSON with this structure (keep it concise):
{
  "totalWeeks": 4,
  "dailySchedule": [
    {
      "day": "Monday",
      "subjects": [
        {
          "subjectName": "Subject Name",
          "subjectCode": "CODE",
          "timeSlot": "9:00 AM - 11:00 AM",
          "topics": ["Topic 1", "Topic 2"],
          "duration": 120
        }
      ],
      "totalStudyHours": 6
    }
  ],
  "weeklyGoals": [
    {
      "week": 1,
      "startDate": "${startDate}",
      "endDate": "date",
      "subjects": [
        {
          "subjectName": "Subject Name",
          "subjectCode": "CODE",
          "topics": ["Chapter 1"],
          "hoursAllocated": 10,
          "completed": false
        }
      ]
    }
  ],
  "studyTips": {
    "general": ["Tip 1", "Tip 2"],
    "subjectSpecific": [
      {
        "subjectName": "Subject Name",
        "tips": ["Tip 1"]
      }
    ]
  },
  "examPreparationStrategy": {
    "timeline": "Last 2 weeks",
    "focusAreas": ["Area 1"],
    "revisionSchedule": ["Week 1: Review", "Week 2: Practice"]
  }
}

Generate complete JSON now (no markdown, just JSON):`.trim();
    }

    /**
     * Parse AI response with robust error recovery
     */
    private parseAIResponse(rawText: string, request: StudyPlanRequest): GeneratedStudyPlan {
        let parsedData: any;
        
        try {
            // First attempt: direct parse
            parsedData = JSON.parse(rawText);
        } catch (parseError) {
            // Second attempt: clean markdown and try again
            let cleanedText = rawText
                .replace(/```json\n?/gi, '')
                .replace(/```\n?/g, '')
                .trim();
            
            try {
                parsedData = JSON.parse(cleanedText);
            } catch (secondError) {
                // Third attempt: extract JSON object using regex
                const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    try {
                        parsedData = JSON.parse(jsonMatch[0]);
                    } catch (thirdError) {
                        // Fourth attempt: repair common JSON issues
                        try {
                            const repairedJson = this.repairJSON(jsonMatch[0]);
                            parsedData = JSON.parse(repairedJson);
                            logger.info('[AiStudyPlanService] JSON repaired and parsed successfully');
                        } catch (finalError) {
                            logger.error(`[AiStudyPlanService] Failed to parse JSON after all attempts. Raw text: ${rawText.substring(0, 500)}`);
                            throw new Error("Failed to parse JSON from AI response");
                        }
                    }
                } else {
                    logger.error(`[AiStudyPlanService] No JSON object found in response. Raw text: ${rawText.substring(0, 500)}`);
                    throw new Error("No JSON object found in AI response");
                }
            }
        }

        // Validate required fields
        if (!parsedData.dailySchedule || !Array.isArray(parsedData.dailySchedule)) {
            throw new Error("Invalid response: missing dailySchedule");
        }

        if (!parsedData.weeklyGoals || !Array.isArray(parsedData.weeklyGoals)) {
            throw new Error("Invalid response: missing weeklyGoals");
        }

        logger.info(`[AiStudyPlanService] Parsed study plan with ${parsedData.dailySchedule.length} days and ${parsedData.weeklyGoals.length} weeks`);

        return {
            dailySchedule: parsedData.dailySchedule,
            weeklyGoals: parsedData.weeklyGoals,
            studyTips: parsedData.studyTips || { general: [], subjectSpecific: [] },
            examPreparationStrategy: parsedData.examPreparationStrategy || {},
            totalWeeks: parsedData.totalWeeks || parsedData.weeklyGoals.length
        };
    }

    /**
     * Repair common JSON formatting issues
     */
    private repairJSON(jsonString: string): string {
        let repaired = jsonString;

        // Fix unescaped newlines in strings
        repaired = repaired.replace(/"([^"]*?)"/g, (match, content) => {
            const fixed = content
                .replace(/\n/g, '\\n')
                .replace(/\r/g, '\\r')
                .replace(/\t/g, '\\t');
            return `"${fixed}"`;
        });

        // Remove trailing commas before closing brackets
        repaired = repaired.replace(/,\s*([}\]])/g, '$1');

        // Fix incomplete strings at the end (truncated responses)
        // If we find an unclosed quote at the end, close it
        const lastQuoteIndex = repaired.lastIndexOf('"');
        const lastBraceIndex = Math.max(repaired.lastIndexOf('}'), repaired.lastIndexOf(']'));
        
        if (lastQuoteIndex > lastBraceIndex) {
            // We have an unclosed quote after the last brace - likely truncated
            // Try to close the string and the object/array
            repaired = repaired.substring(0, lastQuoteIndex + 1);
            
            // Count open braces and brackets
            const openBraces = (repaired.match(/\{/g) || []).length;
            const closeBraces = (repaired.match(/\}/g) || []).length;
            const openBrackets = (repaired.match(/\[/g) || []).length;
            const closeBrackets = (repaired.match(/\]/g) || []).length;
            
            // Close any unclosed structures
            for (let i = 0; i < (openBrackets - closeBrackets); i++) {
                repaired += ']';
            }
            for (let i = 0; i < (openBraces - closeBraces); i++) {
                repaired += '}';
            }
        }

        return repaired;
    }

    /**
     * Generate a template-based study plan (fallback when AI services fail)
     */
    private generateTemplatePlan(request: StudyPlanRequest): GeneratedStudyPlan {
        const { subjects, startDate, endDate, studyHoursPerDay = 6 } = request;
        
        const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
        const totalWeeks = 4; // Default 4 weeks
        
        // Generate daily schedule
        const dailySchedule = days.map((day, index) => {
            const daySubjects = subjects.map((subject, subIndex) => ({
                subjectName: subject.name,
                subjectCode: subject.code,
                timeSlot: `${9 + (subIndex * 2)}:00 AM - ${11 + (subIndex * 2)}:00 AM`,
                topics: [`Chapter ${index + 1}`, `Practice Problems`],
                duration: 120
            }));

            return {
                day,
                subjects: daySubjects.slice(0, Math.ceil(studyHoursPerDay / 2)), // Limit based on study hours
                totalStudyHours: studyHoursPerDay
            };
        });

        // Generate weekly goals
        const weeklyGoals = Array.from({ length: totalWeeks }, (_, weekIndex) => ({
            week: weekIndex + 1,
            startDate: startDate,
            endDate: endDate,
            subjects: subjects.map(subject => ({
                subjectName: subject.name,
                subjectCode: subject.code,
                topics: [`Week ${weekIndex + 1} Topics`, `Assignments`, `Review`],
                hoursAllocated: subject.credits * 3,
                completed: false
            }))
        }));

        // Generate study tips
        const studyTips = {
            general: [
                "Take regular breaks every 50 minutes",
                "Review notes daily before sleeping",
                "Practice active recall and spaced repetition",
                "Stay hydrated and maintain good sleep schedule"
            ],
            subjectSpecific: subjects.map(subject => ({
                subjectName: subject.name,
                tips: [
                    `Focus on understanding core concepts in ${subject.name}`,
                    `Practice problems regularly`,
                    `Create summary notes for quick revision`
                ]
            }))
        };

        // Generate exam preparation strategy
        const examPreparationStrategy = {
            timeline: "Last 2 weeks before exams",
            focusAreas: subjects.map(s => s.name),
            revisionSchedule: [
                "Week 1: Complete topic-wise revision",
                "Week 2: Solve previous year papers and mock tests"
            ]
        };

        return {
            totalWeeks,
            dailySchedule,
            weeklyGoals,
            studyTips,
            examPreparationStrategy
        };
    }
}
