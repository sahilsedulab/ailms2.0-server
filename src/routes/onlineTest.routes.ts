import { Router } from 'express';
import { OnlineTestController } from '../controllers/OnlineTestController';
import { authenticate } from '../middlewares/rbac';
import * as Keycloak from 'keycloak-connect';
import { uploadPdfForAiQuestion } from '../config/multer.config';

export function createOnlineTestRoutes(keycloak: Keycloak.Keycloak): Router {
    const router = Router();
    const controller = new OnlineTestController();

    // ================= TEST =================

    // Create Test (Faculty)
    router.post('/create-test', authenticate(keycloak), controller.createTest.bind(controller));

    // Get tests for faculty
    router.get('/faculty', authenticate(keycloak), controller.getTestForFaculty.bind(controller));

    router.get('/get-questions/:testId', authenticate(keycloak), controller.getQuestionsById.bind(controller));

    router.delete('/delete-question/:questionId', authenticate(keycloak), controller.deleteQuestionById.bind(controller));

    router.post('/go-live/:testId',authenticate(keycloak),controller.goTestLive.bind(controller));

    router.put('/end-test/:testId',authenticate(keycloak),controller.completeTest.bind(controller));
    
    // ================= QUESTIONS =================
    
    // Create Question
    router.post('/create-question',authenticate(keycloak),controller.createQuestions.bind(controller));
    
    // Edit Question
    router.put('/question/:questionId',authenticate(keycloak),controller.editQuestion.bind(controller));
    
    // Delete Question
    router.delete('/question/:questionId',authenticate(keycloak),controller.deleteQuestion.bind(controller));
    // Delete Test
    router.delete('/delete-test/:testId',authenticate(keycloak),controller.deleteTest.bind(controller));
    
    // ================= Student =================
    router.get('/get-test-student', authenticate(keycloak), controller.getTestForStudent.bind(controller));
    router.post('/save-student-answers',authenticate(keycloak),controller.saveStudentAnswers.bind(controller));
    router.get('/get-test-attempt/:testId', authenticate(keycloak), controller.getTestAttemptByStudent.bind(controller));
    router.get('/get-given-test-marks', authenticate(keycloak), controller.getTestsAndTestMarksForStudent.bind(controller));
    router.get('/get-student-by-attempt/:testId', authenticate(keycloak), controller.getStudentsByTestAttempt.bind(controller));
    router.get('/get-student-question-answer/:testId', authenticate(keycloak), controller.getStudentsQuestionAndAnswer.bind(controller));
    router.put('/give-marks/:testId',authenticate(keycloak),controller.giveMarksToStudent.bind(controller));
    router.post('/mark-violoted-rules',authenticate(keycloak),controller.automaticStudentAttemptAsViolatedRules.bind(controller));

    // Generate Questions using AI
    router.post("/test-questions-with-ai",authenticate(keycloak), uploadPdfForAiQuestion, controller.generateQuestionForTestWithAi.bind(controller),);

    return router;
}
