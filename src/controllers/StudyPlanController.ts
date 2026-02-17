import { Request, Response } from 'express';
import { StudyPlanRepository } from '../repositories/StudyPlanRepository';
import { UserRepository } from '../repositories/UserRepository';
import { AiStudyPlanService } from '../services/AiStudyPlanService';
import { getUserFromToken } from '../middlewares/rbac';
import { StudyPlanDifficulty, StudyPlanStatus } from '../entities/StudyPlan';
import logger from '../utils/logger';
import { Subject } from '../entities/Subject';
import AppDataSource from '../ormconfig';
import { param } from '../utils/param';

export class StudyPlanController {
    private studyPlanRepo = new StudyPlanRepository();
    private userRepo = new UserRepository();
    private aiService = new AiStudyPlanService();

    /**
     * POST /api/study-plans/generate
     * One-click AI study plan generation
     */
    public generateStudyPlan = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const { 
                startDate, 
                endDate, 
                difficulty = StudyPlanDifficulty.MODERATE,
                studyHoursPerDay = 6 
            } = req.body;

            // 1. Fetch user profile
            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            // 2. Validate user has required academic info
            if (!user.departmentId || !user.year || !user.semester) {
                logger.warn(`[StudyPlanController] Incomplete profile for user ${user.email}: departmentId=${user.departmentId}, year=${user.year}, semester=${user.semester}`);
                return res.status(400).json({ 
                    success: false, 
                    message: 'Your profile is incomplete. Please update your Year, Department, and Semester in your profile settings.' 
                });
            }

            logger.info(`[StudyPlanController] User ${user.email} has complete profile: departmentId=${user.departmentId}, year=${user.year}, semester=${user.semester}`);

            // 3. Fetch subjects for user's department, year, and semester
            const subjectRepo = AppDataSource.getRepository(Subject);
            const subjects = await subjectRepo.find({
                where: {
                    departmentId: user.departmentId,
                    year: user.year,
                    semester: user.semester,
                    isActive: 1
                }
            });

            if (subjects.length === 0) {
                return res.status(404).json({ 
                    success: false, 
                    message: `No subjects found for ${user.department?.name || 'your department'}, Year ${user.year}, Semester ${user.semester}` 
                });
            }

            logger.info(`[StudyPlanController] Found ${subjects.length} subjects for user ${user.email}`);

            // 4. Prepare subject info for AI
            const subjectInfo = subjects.map(s => ({
                id: s.id,
                code: s.code,
                name: s.name,
                credits: s.credits || 3,
                hoursPerWeek: (s.credits || 3) * 2 // Estimate 2 hours per credit per week
            }));

            // 5. Generate study plan with AI
            const userType = user.role === 'faculty' ? 'FACULTY' : 'STUDENT';
            const { plan, generatedBy, model, generationTimeMs } = await this.aiService.generateStudyPlan({
                subjects: subjectInfo,
                year: user.year,
                semester: user.semester,
                departmentName: user.department?.name || 'Unknown',
                startDate,
                endDate,
                difficulty,
                studyHoursPerDay,
                userId: user.id,
                userType
            });

            // 6. Archive any existing active plans
            await this.studyPlanRepo.archiveActivePlans(user.id);

            // 7. Save the generated plan
            const studyPlan = await this.studyPlanRepo.create({
                userId: user.id,
                departmentId: user.departmentId,
                departmentName: user.department?.name || 'Unknown',
                year: user.year,
                semester: user.semester,
                planName: `${user.department?.name || 'Study'} Plan - Sem ${user.semester} (${new Date().toLocaleDateString()})`,
                description: `AI-generated study plan for ${subjects.length} subjects`,
                difficulty,
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                totalWeeks: plan.totalWeeks,
                subjects: subjectInfo,
                dailySchedule: plan.dailySchedule,
                weeklyGoals: plan.weeklyGoals,
                studyTips: plan.studyTips,
                examPreparationStrategy: plan.examPreparationStrategy,
                status: StudyPlanStatus.ACTIVE,
                generatedBy,
                aiModel: model,
                generationTimeMs
            });

            logger.info(`[StudyPlanController] Successfully created study plan ${studyPlan.id} for user ${user.email}`);

            return res.status(201).json({
                success: true,
                message: 'Study plan generated successfully',
                data: studyPlan
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error generating study plan:', error);
            return res.status(500).json({
                success: false,
                message: error.message || 'Failed to generate study plan'
            });
        }
    };

    /**
     * GET /api/study-plans
     * Get all study plans for the current user
     */
    public getMyStudyPlans = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const { status } = req.query;

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            let plans;
            if (status && Object.values(StudyPlanStatus).includes(status as StudyPlanStatus)) {
                plans = await this.studyPlanRepo.findByStatus(user.id, status as StudyPlanStatus);
            } else {
                plans = await this.studyPlanRepo.findByUserId(user.id);
            }

            return res.status(200).json({
                success: true,
                studyPlans: plans
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error fetching study plans:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch study plans'
            });
        }
    };

    /**
     * GET /api/study-plans/active
     * Get active study plan for the current user
     */
    public getActiveStudyPlan = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const plan = await this.studyPlanRepo.findActiveByUserId(user.id);

            // Return 200 with null if no active plan (not 404)
            return res.status(200).json({
                success: true,
                studyPlan: plan || null
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error fetching active study plan:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch active study plan'
            });
        }
    };

    /**
     * GET /api/study-plans/:id
     * Get a specific study plan by ID
     */
    public getStudyPlanById = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const plan = await this.studyPlanRepo.findById(id);

            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Study plan not found'
                });
            }

            // Ensure user owns this plan
            if (plan.userId !== user.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            return res.status(200).json({
                success: true,
                studyPlan: plan
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error fetching study plan:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch study plan'
            });
        }
    };

    /**
     * PATCH /api/study-plans/:id/progress
     * Update progress for a study plan
     */
    public updateProgress = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);
            const { completedWeeks, overallProgress } = req.body;

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const plan = await this.studyPlanRepo.findById(id);

            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Study plan not found'
                });
            }

            if (plan.userId !== user.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            await this.studyPlanRepo.updateProgress(id, completedWeeks, overallProgress);

            // Auto-complete if progress reaches 100%
            if (overallProgress >= 100) {
                await this.studyPlanRepo.update(id, { status: StudyPlanStatus.COMPLETED });
            }

            const updatedPlan = await this.studyPlanRepo.findById(id);

            return res.status(200).json({
                success: true,
                message: 'Progress updated successfully',
                data: updatedPlan
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error updating progress:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to update progress'
            });
        }
    };

    /**
     * PATCH /api/study-plans/:id/status
     * Update status of a study plan
     */
    public updateStatus = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);
            const { status } = req.body;

            if (!Object.values(StudyPlanStatus).includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid status value'
                });
            }

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const plan = await this.studyPlanRepo.findById(id);

            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Study plan not found'
                });
            }

            if (plan.userId !== user.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const updatedPlan = await this.studyPlanRepo.update(id, { status });

            return res.status(200).json({
                success: true,
                message: 'Status updated successfully',
                data: updatedPlan
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error updating status:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to update status'
            });
        }
    };

    /**
     * PATCH /api/study-plans/:id/archive
     * Archive a study plan (convenience method)
     */
    public archiveStudyPlan = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const plan = await this.studyPlanRepo.findById(id);
            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Study plan not found'
                });
            }

            if (plan.userId !== user.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const updatedPlan = await this.studyPlanRepo.update(id, { status: StudyPlanStatus.ARCHIVED });

            return res.status(200).json({
                success: true,
                message: 'Study plan archived successfully',
                data: updatedPlan
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error archiving study plan:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to archive study plan'
            });
        }
    };

    /**
     * DELETE /api/study-plans/:id
     * Delete a study plan
     */
    public deleteStudyPlan = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);
            const id = param(req.params.id);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const plan = await this.studyPlanRepo.findById(id);

            if (!plan) {
                return res.status(404).json({
                    success: false,
                    message: 'Study plan not found'
                });
            }

            if (plan.userId !== user.id) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            await this.studyPlanRepo.delete(id);

            return res.status(200).json({
                success: true,
                message: 'Study plan deleted successfully'
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error deleting study plan:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to delete study plan'
            });
        }
    };

    /**
     * GET /api/study-plans/statistics
     * Get study plan statistics for the current user
     */
    public getStatistics = async (req: Request, res: Response): Promise<Response> => {
        try {
            const { keycloakId } = getUserFromToken(req);

            const user = await this.userRepo.findByKeycloakId(keycloakId);
            if (!user) {
                return res.status(404).json({ success: false, message: 'User not found' });
            }

            const stats = await this.studyPlanRepo.getStatistics(user.id);

            return res.status(200).json({
                success: true,
                data: stats
            });

        } catch (error: any) {
            logger.error('[StudyPlanController] Error fetching statistics:', error);
            return res.status(500).json({
                success: false,
                message: 'Failed to fetch statistics'
            });
        }
    };
}
