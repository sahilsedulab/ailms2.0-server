import { Router } from 'express';
import * as KeycloakModule from 'keycloak-connect';
import authRoute from './auth.route';
import {createOrganizationRoutes} from './organization.route';
import { createUserRoutes } from './user.route';
import { createStudentProfileRoutes } from './studentProfile.route';
import { createPostRoutes } from './post.route';
import { createCommentRoutes } from './comment.route';
import { createUploadRoutes } from './upload.route';
import { createFollowRoutes } from './follow.route';
import { createActivityRoutes } from './activity.route';
import { createChatRoutes } from './ChatRoutes';
import { createStoryRoutes } from './story.route';
import { createNoticeRoutes } from './notice.route';
import { createLectureRoutes } from './lecture.route';
import { createAttendanceRoutes } from './attendance.route';
import { createCourseRoutes } from './course.route';
import { createVideoRoutes } from './video.route';
import { createStudyMaterialRoutes } from './studymaterial.route';
import { createAssignmentSubmissionRoutes } from './assignmentSubmission.route';
import { createAiDoubtRoutes } from './aiDoubt.route';
import { createVivaRoutes } from './viva.routes';
import { createChallengeRoutes } from './challenge.route';
import { createOnlineTestRoutes } from './onlineTest.routes';
import { createStudyPlanRoutes } from './studyPlan.route';
import { createGameRoutes } from './aigame.route';
import { createAudioRoutes } from './audio.route';
import { createTimeTrackRoutes } from './studentTimeTrack.route';
import { createTokenAnalyticsRoutes } from './tokenAnalyticsRoutes';
import { createTopicPlanRoutes } from './topicPlan.route';
import { createChatHistoryRoutes } from './chatHistory.route';
import { createAiConfigurationRoutes } from './aiConfiguration.route';
import { createOdysseyRoutes } from './Odyssey.route';
import { createSelfStudyRoutes } from './selfStudy.routes';
import { createAchievementRoutes } from './achievementRoutes';
import { createTournamentRoutes } from './tournament.route';

type KeycloakInstance = KeycloakModule.Keycloak;

interface IRoute {
    path: string;
    route: (keycloak: KeycloakInstance) => Router;
}

/**
 * Main router configuration
 * All routes are prefixed with /api in app.ts
 */
export default (keycloak: KeycloakInstance): Router => {
    const router = Router();

    // Define all application routes
    const routes: IRoute[] = [
        {
            path : '/tournament',
            route : createTournamentRoutes
        },
        {
            path: '/achievements',
            route: createAchievementRoutes,
        },
        {
            path : '/odyssey',
            route:createOdysseyRoutes
        },
        {
            path: '/admin/ai-config',
            route: createAiConfigurationRoutes,
        },
        {
            path: '/self-study',
            route: createSelfStudyRoutes,
        },
        {
            path : '/topic-cover',
            route : createTopicPlanRoutes,
        },
        {
            path: '/chat-history',
            route: createChatHistoryRoutes,
        },
        {
            path: '/games',
            route: createGameRoutes,
        },
        {
            path: '/study-plans',
            route: createStudyPlanRoutes,
        },
        {
            path: '/challenges',
            route: createChallengeRoutes,
        },
        {
            path: '/test',
            route: createOnlineTestRoutes,
        },
        {
            path: '/viva',
            route: createVivaRoutes,
        },
        {
            path: '/videos',
            route: createVideoRoutes,
        },
        {
            path : '/study-materials',
            route : createStudyMaterialRoutes
        },
        {
            path: '/assignment-submissions',
            route: createAssignmentSubmissionRoutes
        },
        {
            path: '/ai-doubt-solver',
            route: createAiDoubtRoutes
        },
        {
            path: '/courses',
            route: createCourseRoutes,
        },
        {
            path: '/lectures',
            route: createLectureRoutes,
        },
        {
            path: '/attendance',
            route: createAttendanceRoutes,
        },
        {
            path: '/notices',
            route: createNoticeRoutes,
        },
        {
            path: '/story',
            route: createStoryRoutes,
        },
        {
            path: '/chat',
            route: createChatRoutes,
        },
        {
            path: '/auth',
            route: authRoute,
        },
        {
            path: '/organizations',
            route: createOrganizationRoutes,
        },
        {
            path: '/users',
            route: createUserRoutes,
        },
        {
            path: '/student-profiles',
            route: createStudentProfileRoutes,
        },
        {
            path: '/posts',
            route: createPostRoutes,
        },
        {
            path: '/follows',
            route: createFollowRoutes,
        },
        {
            path: '/activities',
            route: createActivityRoutes,
        },
        {
            path: '/upload',
            route: createUploadRoutes,
        },
        {
            path: '/audios',
            route: createAudioRoutes,
        },
        {
            path: '/time-track',
            route: createTimeTrackRoutes,
        },
        {
            path: '/token-analytics',
            route: createTokenAnalyticsRoutes,
        },
        {
            path: '/',
            route: createCommentRoutes,
        },
    ];

    // Register all routes
    routes.forEach((route) => {
        router.use(route.path, route.route(keycloak));
    });

    // Health check endpoint (unprotected)
    router.get('/health', (req, res) => {
        res.status(200).json({
            status: 'OK',
            message: 'Server is running',
            timestamp: new Date().toISOString()
        });
    });

    return router;
};
