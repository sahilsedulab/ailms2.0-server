import { Request, Response } from "express";
import { TestRepository } from "../repositories/TestRepository";
import { TestStatus } from "../entities/Test";
import { SubjectRepository } from "../repositories/OrganizationRepository";
import { getUserFromToken } from "../middlewares/rbac";
import { UserRepository } from "../repositories/UserRepository";
import { QuestionRepository } from "../repositories/QuestionRepository";
import { getIO } from "../sockets/socket";
import { Question, QuestionType } from "../entities/Questions";
import { TestAttemptRepository } from "../repositories/TestAttemptRepository";
import { StudentAnswerRepository } from "../repositories/StudentAnswerRepository";
import { param } from "../utils/param";
import { AttemptStatus } from "../entities/TestAttempt";
import pdfService from "../services/PdfService";
import { AiTestQuestionGenerationService } from "../services/AiTestQuestionGenerationService";
import logger from "../utils/logger";
import { ActivityService } from "../services/ActivityService";

const testRepository = new TestRepository();
const subjectRepository = new SubjectRepository();
const userRepository = new UserRepository();
const questionRepository = new QuestionRepository();
const testAttemptRepository = new TestAttemptRepository();
const studentAnswerRepository = new StudentAnswerRepository();
const activityService = new ActivityService();

export class OnlineTestController {
  public async createTest(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const {
        testname,
        division,
        semester,
        year,
        subjectId,
        test_duration,
        time,
        date,
      } = req.body;

      // 🔐 Validation
      if (
        !testname ||
        !division ||
        !semester ||
        !subjectId ||
        !test_duration ||
        !time ||
        !date
      ) {
        return res.status(400).json({
          message: "All required fields must be provided",
        });
      }

      const subject = await subjectRepository.findById(subjectId);

      if (!subject) {
        return res.status(404).json({ message: "Subject not found" });
      }

      const test = await testRepository.create({
        testname,
        division,
        semester,
        year,
        subjectId,
        test_duration,
        time,
        date,
        createdBy: user.id,
        status: TestStatus.DRAFT,
      });

      return res.status(201).json({
        message: "Test created successfully",
        data: test,
      });
    } catch (error) {
      console.error("Create Test Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async createQuestions(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const { testId, questions } = req.body;

      // ✅ Basic validation
      if (!testId || !Array.isArray(questions) || questions.length === 0) {
        return res.status(400).json({
          message: "testId and questions array are required",
        });
      }

      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message: "Questions can only be added when test is in DRAFT status",
        });
      }

      const questionEntities = await Promise.all(
        questions.map(async (q: any) => {
          if (!q.question || !q.type || !q.marks) {
            throw new Error("Each question must have question, type and marks");
          }

          if (q.type !== QuestionType.TEXT) {
            if (!Array.isArray(q.options) || q.options.length === 0) {
              throw new Error("Options are required for MCQ / CHECKBOX");
            }
            if (
              !Array.isArray(q.correctAnswers) ||
              q.correctAnswers.length === 0
            ) {
              throw new Error(
                "Correct answers are required for MCQ / CHECKBOX",
              );
            }
          }

          // ✅ await the creation
          return await questionRepository.create({
            testId,
            question: q.question,
            type: q.type,
            marks: q.marks,
            options: q.options ?? [],
            correctAnswers: q.correctAnswers ?? [],
            createdBy: user.id,
          });
        }),
      );

      return res.status(201).json({
        message: "Questions created successfully",
        count: questionEntities.length,
        data: questionEntities,
      });
    } catch (error: any) {
      console.error("Create Questions Error:", error);

      return res.status(500).json({
        message: error.message || "Internal server error",
      });
    }
  }

  public async editQuestion(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const questionId = param(req.params.questionId);
      const { question, marks } = req.body;

      if (!questionId) {
        return res.status(400).json({ message: "questionId is required" });
      }

      const existingQuestion = await questionRepository.findById(questionId);
      if (!existingQuestion) {
        return res.status(404).json({ message: "Question not found" });
      }

      const test = await testRepository.findById(existingQuestion.testId);

      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      if (test.status !== TestStatus.DRAFT) {
        return res
          .status(400)
          .json({
            message:
              "Questions can only be edited when test is in DRAFT status",
          });
      }

      const updatedQuestion = await questionRepository.update(questionId, {
        question,
        marks,
      });

      return res.status(200).json({
        message: "Question updated successfully",
        data: updatedQuestion,
      });
    } catch (error) {
      console.error("Edit Question Error:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async deleteQuestion(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const questionId = param(req.params.questionId);

      if (!questionId) {
        return res.status(400).json({ message: "questionId is required" });
      }

      const existingQuestion = await questionRepository.findById(questionId);
      if (!existingQuestion) {
        return res.status(404).json({ message: "Question not found" });
      }

      // 🔎 Check test status
      const test = await testRepository.findById(existingQuestion.testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message: "Questions can only be deleted when test is in DRAFT status",
        });
      }

      await questionRepository.delete(questionId);

      return res.status(200).json({
        message: "Question deleted successfully",
      });
    } catch (error) {
      console.error("Delete Question Error:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async goTestLive(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // 🔒 Only DRAFT test can go LIVE
      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message: "Only DRAFT test can be made live",
        });
      }

      // ✅ Ensure test has at least one question
      const questionCount = await questionRepository.countByTestId(testId);
      if (questionCount === 0) {
        return res.status(400).json({
          message: "Cannot go live without questions",
        });
      }

      // 🚀 Update test status to ACTIVE
      await testRepository.update(testId, { status: TestStatus.ACTIVE });

      // 📢 Create activity for students when test goes live
      try {
        await activityService.createMyTestActivity(user.id, testId, test.subjectId);
      } catch (activityError) {
        // Log error but don't fail the main operation
        console.error("Error creating test activity:", activityError);
      }

      // 🔔 Emit socket event to all students in test room
      const io = getIO();
      io.to(`test_${testId}`).emit("TEST_LIVE", {
        testId,
        message: "Test is now LIVE",
        facultyId: user.id,
      });

      return res.status(200).json({
        message: "Test is now LIVE",
      });
    } catch (error) {
      console.error("Go Test Live Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getTestForFaculty(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Optional query filter
      const { status } = req.query;

      // Validate status if provided
      if (status && !Object.values(TestStatus).includes(status as TestStatus)) {
        return res.status(400).json({ message: "Invalid test status" });
      }

      // Fetch tests created by this faculty
      const tests = await testRepository.findByFaculty(
        user.id,
        status as TestStatus | undefined,
      );

      return res.status(200).json({
        message: "Tests fetched successfully",
        data: tests,
      });
    } catch (error) {
      console.error("Get Test For Faculty Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getQuestionsById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      // Verify test exists
      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // Fetch questions for the test
      const questions = await questionRepository.findByTestId(testId);

      return res.status(200).json({
        message: "Questions fetched successfully",
        count: questions.length,
        data: questions,
      });
    } catch (error) {
      console.error("Get Questions By Id Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async editQuestionById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const questionId = param(req.params.questionId);
      const { question, marks, type, options, correctAnswers } = req.body;

      if (!questionId) {
        return res.status(400).json({ message: "questionId is required" });
      }

      // Find existing question
      const existingQuestion = await questionRepository.findById(questionId);
      if (!existingQuestion) {
        return res.status(404).json({ message: "Question not found" });
      }

      // Verify test exists and is in DRAFT status
      const test = await testRepository.findById(existingQuestion.testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message: "Questions can only be edited when test is in DRAFT status",
        });
      }

      // Validate question data
      if (type && type !== QuestionType.TEXT) {
        if (!Array.isArray(options) || options.length === 0) {
          return res.status(400).json({
            message: "Options are required for MCQ / CHECKBOX questions",
          });
        }
        if (!Array.isArray(correctAnswers) || correctAnswers.length === 0) {
          return res.status(400).json({
            message:
              "Correct answers are required for MCQ / CHECKBOX questions",
          });
        }
      }

      // Prepare update data
      const updateData: Partial<Question> = {};
      if (question !== undefined) updateData.question = question;
      if (marks !== undefined) updateData.marks = marks;
      if (type !== undefined) updateData.type = type;
      if (options !== undefined) updateData.options = options;
      if (correctAnswers !== undefined)
        updateData.correctAnswers = correctAnswers;

      // Update question
      const updatedQuestion = await questionRepository.update(
        questionId,
        updateData,
      );

      return res.status(200).json({
        message: "Question updated successfully",
        data: updatedQuestion,
      });
    } catch (error) {
      console.error("Edit Question By Id Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async deleteQuestionById(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const questionId = param(req.params.questionId);

      if (!questionId) {
        return res.status(400).json({ message: "questionId is required" });
      }

      // Find existing question
      const existingQuestion = await questionRepository.findById(questionId);
      if (!existingQuestion) {
        return res.status(404).json({ message: "Question not found" });
      }

      // Verify test exists and is in DRAFT status
      const test = await testRepository.findById(existingQuestion.testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message: "Questions can only be deleted when test is in DRAFT status",
        });
      }

      // Delete the question
      await questionRepository.delete(questionId);

      return res.status(200).json({
        message: "Question deleted successfully",
      });
    } catch (error) {
      console.error("Delete Question By Id Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async completeTest(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // Only ACTIVE tests can be completed
      if (test.status !== TestStatus.ACTIVE) {
        return res.status(400).json({
          message: "Only ACTIVE tests can be completed",
        });
      }

      // Update test status to COMPLETED
      await testRepository.update(testId, { status: TestStatus.COMPLETED });

      // Emit socket event to all students in test room
      const io = getIO();
      io.to(`test_${testId}`).emit("TEST_COMPLETED", {
        testId,
        message: "Test has been completed by instructor",
      });

      return res.status(200).json({
        message: "Test completed successfully",
      });
    } catch (error) {
      console.error("Complete Test Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getTestForStudent(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      const status = "ACTIVE"; // only Active test will be fetech

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      // Validate status if provided
      if (status && !Object.values(TestStatus).includes(status as TestStatus)) {
        return res.status(400).json({ message: "Invalid test status" });
      }
      // Fetch tests for the student's division and semester
      const tests = await testRepository.findForStudent(
        user.division as string,
        user.semester as string,
        user.year,
        status as TestStatus | undefined,
      );

      return res.status(200).json({
        message: "Tests fetched successfully",
        data: tests,
      });
    } catch (error) {
      console.error("Get Test For Student Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async saveStudentAnswers(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      /* ================= AUTH ================= */
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      /* ================= BODY VALIDATION ================= */
      const { testId, answers } = req.body;

      if (!testId || !Array.isArray(answers) || answers.length === 0) {
        return res
          .status(400)
          .json({ message: "testId and answers array are required" });
      }

      for (const a of answers) {
        if (!a.questionId) {
          return res
            .status(400)
            .json({ message: "questionId is required for each answer" });
        }
      }

      /* ================= TEST VALIDATION ================= */
      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      if (test.status !== TestStatus.ACTIVE) {
        return res
          .status(400)
          .json({ message: "Answers can only be submitted for ACTIVE tests" });
      }

      /* ================= ATTEMPT ================= */
      let attempt = await testAttemptRepository.findActiveAttempt(
        user.id,
        testId,
      );

      if (!attempt) {
        attempt = await testAttemptRepository.create({
          studentId: user.id,
          testId,
          division: user.division,
          year: user.year,
          semester: user.semester,
        });
      }

      /* ================= SAVE ANSWERS ================= */
      for (const ans of answers) {
        const { questionId, answer } = ans;

        const question = await questionRepository.findById(questionId);
        if (!question || question.testId !== testId) continue;

        const existingAnswer =
          await studentAnswerRepository.findByAttemptAndQuestion(
            attempt.id,
            questionId,
          );

        if (existingAnswer) {
          await studentAnswerRepository.update(existingAnswer.id, {
            answer,
          });
        } else {
          await studentAnswerRepository.create({
            studentId: user.id,
            attemptId: attempt.id,
            questionId,
            answer,
          });
        }
      }

      return res.status(200).json({
        message: "Answers saved successfully",
        attemptId: attempt.id,
      });
    } catch (error) {
      console.error("Save Student Answers Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getTestAttemptByStudent(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({
          message: "testId is required",
        });
      }

      const attempt = await testAttemptRepository.findByStudentAndTest(
        user.id,
        testId,
      );

      if (!attempt) {
        return res.status(404).json({
          message: "Test attempt not found",
        });
      }

      return res.status(200).json({
        message: "Test attempt fetched successfully",
        data: attempt,
      });
    } catch (error) {
      console.error("Get Test Attempt Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getStudentsByTestAttempt(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      const attempts = await testAttemptRepository.findStudentsByTestId(testId);

      if (!attempts) {
        return res.status(400).json({ message: "Student not found" });
      }

      return res.status(200).json({
        message: "Test attempt fetched successfully",
        data: attempts,
      });
    } catch (error) {
      console.error("Get Test Attempt Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getStudentsQuestionAndAnswer(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      const answers = await studentAnswerRepository.findByTestId(testId);

      return res.status(200).json({
        message: "Student answers fetched successfully",
        count: answers.length,
        data: answers,
      });
    } catch (error) {
      console.error("Get Student Question & Answer Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async giveMarksToStudent(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);
      const { studentId, totalMarks } = req.body;

      // Validation
      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      if (!studentId) {
        return res.status(400).json({ message: "studentId is required" });
      }

      if (totalMarks === undefined || totalMarks === null) {
        return res.status(400).json({ message: "totalMarks is required" });
      }

      if (typeof totalMarks !== "number" || totalMarks < 0) {
        return res
          .status(400)
          .json({ message: "totalMarks must be a non-negative number" });
      }

      // Verify test exists
      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // Find the test attempt
      const attempt = await testAttemptRepository.findByStudentAndTest(
        studentId,
        testId,
      );
      if (!attempt) {
        return res
          .status(404)
          .json({ message: "Test attempt not found for this student" });
      }

      // Update total marks
      const updatedAttempt = await testAttemptRepository.update(attempt.id, {
        totalMarks,
        status: AttemptStatus.EVALUATED,
      });

      return res.status(200).json({
        message: "Marks assigned successfully",
        data: updatedAttempt,
      });
    } catch (error) {
      console.error("Give Marks To Student Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async deleteTest(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const testId = param(req.params.testId);

      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      // Find the test
      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // Check if user is authorized to delete this test (only creator can delete)
      if (test.createdBy !== user.id) {
        return res
          .status(403)
          .json({ message: "You are not authorized to delete this test" });
      }

      // Only allow deletion of DRAFT tests to prevent data loss
      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message:
            "Only DRAFT tests can be deleted. Active or completed tests cannot be deleted.",
        });
      }

      // Check if test has any attempts (additional safety check)
      const attempts = await testAttemptRepository.findStudentsByTestId(testId);
      if (attempts && attempts.length > 0) {
        return res.status(400).json({
          message: "Cannot delete test that has student attempts",
        });
      }

      // Delete all questions associated with the test first
      const questions = await questionRepository.findByTestId(testId);
      for (const question of questions) {
        await questionRepository.delete(question.id);
      }

      // Delete the test
      await testRepository.delete(testId);

      return res.status(200).json({
        message: "Test deleted successfully",
      });
    } catch (error) {
      console.error("Delete Test Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async getTestsAndTestMarksForStudent(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      const data = await testAttemptRepository.findByStudentGivenTest(user.id);

      if (!data) {
        return res.status(404).json({ message: "Tests not found" });
      }

      return res.status(200).json({
        message: "Test retrived successfully",
        data: data,
      });
    } catch (error) {
      console.error("Delete Test Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async generateQuestionForTestWithAi(
    req: Request,
    res: Response,
  ): Promise<Response> {
    try {
      /* ================= AUTH ================= */
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const user = await userRepository.findByKeycloakId(keycloakId);

      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      /* ================= VALIDATION ================= */
      const { testId, topic, numberOfQuestions, questionType } = req.body;
      const pdfFile = req.file;

      const selectedQuestionType: QuestionType =
        questionType ?? QuestionType.MCQ;

      if (!Object.values(QuestionType).includes(selectedQuestionType)) {
        return res.status(400).json({
          message: `questionType must be one of: ${Object.values(QuestionType).join(", ")}`,
        });
      }

      // Validate required fields
      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      if (!topic || typeof topic !== "string" || topic.trim().length === 0) {
        return res.status(400).json({
          message: "topic is required and must be a non-empty string",
        });
      }

      if (!numberOfQuestions || numberOfQuestions < 1) {
        return res.status(400).json({
          message:
            "numberOfQuestions is required and must be a positive number",
        });
      }

      if (numberOfQuestions > 10) {
        return res
          .status(400)
          .json({ message: "Cannot generate more than 10 questions at once" });
      }

      if (!pdfFile) {
        return res.status(400).json({ message: "PDF file is required" });
      }

      if (pdfFile.mimetype !== "application/pdf") {
        return res.status(400).json({
          message: "Only PDF files are allowed",
        });
      }

      /* ================= TEST VALIDATION ================= */
      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // Only allow AI generation for DRAFT tests
      if (test.status !== TestStatus.DRAFT) {
        return res.status(400).json({
          message: "Questions can only be generated for DRAFT tests",
        });
      }

      // Verify user is the test creator
      if (test.createdBy !== user.id) {
        return res.status(403).json({
          message: "You are not authorized to add questions to this test",
        });
      }

      /* ================= PDF UPLOAD TO GEMINI ================= */
      let fileUri: string = "";
      let fileName: string = "";
      try {
        const geminiService = require("../services/GeminiService").default;

        const uploadedFile = await geminiService.uploadPdfForAiQuestionGeneration(pdfFile.path);
        fileUri = uploadedFile.uri;
        fileName = uploadedFile.name;

        logger.info(`[OnlineTestController] PDF uploaded to Gemini: ${fileName}`);
      } catch (uploadError: any) {
        console.error("PDF upload error:", uploadError);
        return res.status(400).json({
          message:
            "Failed to upload PDF to Gemini. Ensure the file is a valid, readable PDF.",
        });
      }

      /* ================= AI GENERATION WITH FILE API ================= */
      let generatedQuestions: any[] = [];
      try {
        const aiService = new AiTestQuestionGenerationService();

        const userType = user.role === 'faculty' ? 'FACULTY' : 'STUDENT';
        generatedQuestions = await aiService.generateTestQuestionsWithFileApi(
          fileUri,
          "application/pdf",
          topic,
          numberOfQuestions,
          selectedQuestionType,
          user.id,
          userType
        );

        logger.info(
          `[OnlineTestController] Generated ${generatedQuestions.length} questions from PDF`,
        );
      } catch (aiError: any) {
        console.error("AI generation error:", aiError);

        // Try to delete the uploaded file from Gemini
        try {
          const geminiService = require("../services/GeminiService").default;
          await geminiService.deleteFile(fileName);
        } catch (cleanupError) {
          console.warn("Failed to cleanup Gemini file:", cleanupError);
        }

        return res.status(500).json({
          message: `Failed to generate questions with AI: ${aiError.message || "Unknown error"}`,
        });
      }

      /* ================= CLEANUP GEMINI FILE ================= */
      try {
        const geminiService = require("../services/GeminiService").default;
        await geminiService.deleteFile(fileName);
        logger.info(
          `[OnlineTestController] Cleaned up Gemini file: ${fileName}`,
        );
      } catch (cleanupError) {
        console.warn("Failed to cleanup Gemini file:", cleanupError);
      }

      /* ================= FORMAT RESPONSE ================= */
      const formattedQuestions = generatedQuestions.map((q: any) => {
        // For MCQ questions with options
        if (q.options && Array.isArray(q.options) && q.options.length > 0) {
          return {
            question: q.questionText,
            type: QuestionType.MCQ,
            marks: 1, // Default marks, can be customized later
            options: q.options.map((option: string, index: number) => ({
              id: index + 1,
              label: option,
            })),
            correctAnswers: [
              {
                id: q.options.indexOf(q.correctAnswer) + 1,
                label: q.correctAnswer,
              },
            ],
          };
        }
        // For TEXT/ESSAY questions without options
        else {
          return {
            question: q.questionText,
            type: QuestionType.TEXT,
            marks: 1,
          };
        }
      });

      /* ================= CLEANUP LOCAL TEMP FILE ================= */
      try {
        const fs = require("fs");
        if (fs.existsSync(pdfFile.path)) {
          fs.unlinkSync(pdfFile.path);
        }
      } catch (cleanupError) {
        console.warn("Failed to cleanup uploaded PDF temp file:", cleanupError);
      }

      /* ================= RESPONSE ================= */
      return res.status(200).json({
        message: `Successfully generated ${formattedQuestions.length} questions`,
        count: formattedQuestions.length,
        data: formattedQuestions,
      });
    } catch (error) {
      console.error("Generate Question With AI Error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }

  public async markStudentAttemptAsViolatedRules(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const faculty = await userRepository.findByKeycloakId(keycloakId);

      if (!faculty || faculty.role !== 'faculty') {
        return res.status(403).json({ message: "Only faculty can mark violations" });
      }

      const { studentId, testId } = req.body;

      // Validate required fields
      if (!studentId || !testId) {
        return res.status(400).json({ message: "studentId and testId are required" });
      }

      // Find the test attempt
      const testAttempt = await testAttemptRepository.findByStudentAndTest(studentId, testId);

      if (!testAttempt) {
        return res.status(404).json({ message: "Test attempt not found" });
      }

      // Check if already marked as violated
      if (testAttempt.status === AttemptStatus.VIOLATEDRULES) {
        return res.status(400).json({ message: "Test attempt already marked as violated" });
      }

      // Update the test attempt status to VIOLATEDRULES
      await testAttemptRepository.update(testAttempt.id, {
        status: AttemptStatus.VIOLATEDRULES,
        submittedAt: new Date(),
        totalMarks: 0
      });

      logger.info('Test attempt marked as violated rules', {
        testAttemptId: testAttempt.id,
        studentId,
        testId,
        markedBy: faculty.email
      });

      return res.status(200).json({
        message: "Test attempt marked as violated rules successfully"
      });

    } catch (error) {
      logger.error("Error marking test attempt as violated", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }

  public async automaticStudentAttemptAsViolatedRules(req: Request, res: Response): Promise<Response> {
    try {
      const { keycloakId } = getUserFromToken(req);

      if (!keycloakId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const student = await userRepository.findByKeycloakId(keycloakId);

      if (!student || student.role !== 'student') {
        return res.status(403).json({ message: "Only students can trigger this action" });
      }

      const { testId } = req.body;

      // Validate required field
      if (!testId) {
        return res.status(400).json({ message: "testId is required" });
      }

      // Check if test exists
      const test = await testRepository.findById(testId);
      if (!test) {
        return res.status(404).json({ message: "Test not found" });
      }

      // Check if student already has a violated attempt for this test
      const existingAttempt = await testAttemptRepository.findByStudentAndTest(student.id, testId);
      if (existingAttempt && existingAttempt.status === AttemptStatus.VIOLATEDRULES) {
        return res.status(400).json({ message: "Test attempt already marked as violated" });
      }

      // Create new test attempt with VIOLATEDRULES status
      const violatedAttempt = await testAttemptRepository.create({
        studentId: student.id,
        testId: testId,
        status: AttemptStatus.VIOLATEDRULES,
        submittedAt: new Date(),
        totalMarks: 0,
        division: student.division,
        semester: student.semester,
        year: student.year
      });

      logger.warn('Test attempt automatically created as violated rules', {
        testAttemptId: violatedAttempt.id,
        studentId: student.id,
        studentEmail: student.email,
        testId,
        reason: 'Tab switching violation'
      });

      // Emit socket event to notify faculty/admin
      try {
        const io = getIO();
        io.emit('test-violation', {
          testAttemptId: violatedAttempt.id,
          studentId: student.id,
          studentName: student.fullname,
          testId,
          reason: 'Tab switching violation',
          timestamp: new Date()
        });
      } catch (socketError) {
        logger.error('Error emitting test violation event', socketError);
      }

      return res.status(200).json({
        message: "Your test has been terminated due to rule violation",
        violated: true
      });

    } catch (error) {
      logger.error("Error automatically marking test attempt as violated", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  }
}
