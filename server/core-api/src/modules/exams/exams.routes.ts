import { canTakeExam } from '../courses/student-access.js';
import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import {
  ExamDifficulty,
  ExamType,
  PredefinedBossType,
  Prisma,
  QuestionType,
  SubmissionStatus,
  SubmissionType,
} from '@prisma/client';
import { prisma } from '../../database/index.js';
import {
  authenticate,
  optionalAuthenticate,
  requirePermission,
  requireRoles,
} from '../../middleware/auth.js';
import { grantRewards } from '../gamification/achievement.service.js';

const MAX_IDEMPOTENCY_ENTRIES = 500;
const submissionTokenCache = new Map<string, string>();
const inFlightSubmissions = new Map<string, Promise<{ statusCode: number; payload: any }>>();
const MAX_EXAM_EXITS = 3;
const exitPenaltyFeedback = 'به دلیل ثبت بیش از سه خروج از برنامه در حین آزمون، نمرهٔ آزمون صفر شد.';

async function lockExamSubmission(tx: Prisma.TransactionClient, id: string) {
  const [submission] = await tx.$queryRaw<
    Array<{ userId: string; submittedAt: Date | null }>
  >`SELECT "userId", "submittedAt" FROM "ExamSubmission" WHERE "id" = ${id} FOR UPDATE`;
  return submission;
}

function buildReplayOutcome(firstOutcome: { statusCode: number; payload: any }): {
  statusCode: number;
  payload: any;
} {
  if (firstOutcome.statusCode !== 200) {
    return firstOutcome;
  }
  const firstPayload = firstOutcome.payload;
  return {
    statusCode: 200,
    payload: {
      ...firstPayload,
      xpEarned: 0,
      gemsEarned: 0,
      ...(firstPayload.result
        ? {
            result: {
              ...firstPayload.result,
              xpEarned: 0,
              gemsEarned: 0,
            },
          }
        : {}),
    },
  };
}

function rememberSubmissionToken(key: string, submissionId: string) {
  if (submissionTokenCache.size >= MAX_IDEMPOTENCY_ENTRIES) {
    const oldestKey = submissionTokenCache.keys().next().value;
    if (oldestKey !== undefined) {
      submissionTokenCache.delete(oldestKey);
    }
  }
  submissionTokenCache.set(key, submissionId);
}

function normalizeBooleanAnswer(value: string): boolean | null {
  const v = value.trim().toLowerCase();
  if (['true', '1', 'yes', 'صحیح', 'درست', 'بله'].includes(v)) return true;
  if (['false', '0', 'no', 'غلط', 'نادرست', 'خیر'].includes(v)) return false;
  return null;
}

export function isObjectiveAnswerCorrect(
  question: {
    type: QuestionType | string;
    submissionType: SubmissionType | string;
    options?: unknown;
    correctAnswer?: string | null;
  },
  submittedValue: string | null | undefined
): boolean {
  if (!submittedValue || !submittedValue.trim()) return false;
  if (question.submissionType === SubmissionType.PAPER_UPLOAD || question.type === QuestionType.DESCRIPTIVE) {
    return false;
  }
  if (!question.correctAnswer || !question.correctAnswer.trim()) {
    return false;
  }

  const expectedRaw = question.correctAnswer.trim();
  const actualRaw = submittedValue.trim();

  if (question.type === QuestionType.TRUE_FALSE) {
    const expectedBool = normalizeBooleanAnswer(expectedRaw);
    const actualBool = normalizeBooleanAnswer(actualRaw);
    if (expectedBool !== null && actualBool !== null) {
      return expectedBool === actualBool;
    }
  }

  const expectedLower = expectedRaw.toLowerCase();
  const actualLower = actualRaw.toLowerCase();
  if (expectedLower === actualLower) return true;

  // Resolve option id <-> text mapping when options are { id, text } objects
  if (Array.isArray(question.options)) {
    for (const opt of question.options) {
      if (opt && typeof opt === 'object') {
        const optId = String((opt as any).id ?? '').trim().toLowerCase();
        const optText = String((opt as any).text ?? '').trim().toLowerCase();
        if (
          (actualLower === optId || actualLower === optText) &&
          (expectedLower === optId || expectedLower === optText)
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

function formatExamRecord(exam: any) {
  const createdIso = exam.createdAt ? new Date(exam.createdAt).toISOString() : new Date().toISOString();
  const updatedIso = exam.updatedAt ? new Date(exam.updatedAt).toISOString() : createdIso;
  const endIso = new Date(new Date(createdIso).getTime() + 365 * 24 * 60 * 60 * 1000).toISOString();

  return {
    id: exam.id,
    courseId: exam.courseId,
    title: exam.title,
    description: exam.description ?? null,
    type: exam.type,
    difficulty: exam.difficulty,
    bossType: exam.bossType ?? null,
    durationMin: exam.durationMin,
    durationMinutes: exam.durationMin,
    passScore: exam.passScore,
    xpReward: exam.xpReward,
    startTime: createdIso,
    endTime: endIso,
    createdAt: createdIso,
    updatedAt: updatedIso,
    ...(exam._count ? { _count: exam._count } : {}),
  };
}

function formatInVideoQuizSummary(quiz: any) {
  const createdIso = quiz.createdAt ? new Date(quiz.createdAt).toISOString() : new Date().toISOString();
  return {
    id: quiz.id,
    courseId: quiz.lesson?.chapter?.courseId ?? '',
    lessonId: quiz.lessonId,
    title: quiz.question || quiz.lesson?.title || '',
    question: quiz.question,
    description: quiz.lesson?.title ?? null,
    type: quiz.type,
    timestampSec: quiz.timestampSec,
    xpReward: quiz.xpReward,
    createdAt: createdIso,
    updatedAt: createdIso,
  };
}

export const examRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // List exams and in-video quizzes with filtering & pagination
  fastify.get(
    '/',
    {
      schema: {
        tags: ['Exams'],
        summary: 'List assessments, boss battle exams, and in-video quizzes',
        querystring: {
          type: 'object',
          properties: {
            courseId: { type: 'string' },
            type: { type: 'string' },
            difficulty: { type: 'string' },
            search: { type: 'string' },
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 20 },
          },
        },
      },
    },
    async (request) => {
      const {
        courseId,
        type,
        difficulty,
        search,
        page = 1,
        limit = 20,
      } = request.query as {
        courseId?: string;
        type?: string;
        difficulty?: string;
        search?: string;
        page?: number;
        limit?: number;
      };

      const parsedPage = Math.max(1, Number(page) || 1);
      const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
      const skip = (parsedPage - 1) * parsedLimit;

      const examWhere: any = {};
      if (courseId) {
        examWhere.courseId = courseId;
      }
      if (type) {
        const upperType = type.toUpperCase();
        if ((Object.values(ExamType) as string[]).includes(upperType)) {
          examWhere.type = upperType as ExamType;
        }
      }
      if (difficulty) {
        const upperDiff = difficulty.toUpperCase();
        if ((Object.values(ExamDifficulty) as string[]).includes(upperDiff)) {
          examWhere.difficulty = upperDiff as ExamDifficulty;
        } else if (upperDiff === 'BOSS') {
          examWhere.type = ExamType.BOSS_BATTLE;
        }
      }
      if (search && search.trim()) {
        const term = search.trim();
        examWhere.OR = [
          { title: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
        ];
      }

      const quizWhere: any = {};
      if (courseId) {
        quizWhere.lesson = { chapter: { courseId } };
      }
      if (search && search.trim()) {
        const term = search.trim();
        quizWhere.OR = [
          { question: { contains: term, mode: 'insensitive' } },
          { lesson: { title: { contains: term, mode: 'insensitive' } } },
        ];
      }

      const [exams, totalCount, rawQuizzes] = await Promise.all([
        prisma.exam.findMany({
          where: examWhere,
          skip,
          take: parsedLimit,
          orderBy: { createdAt: 'desc' },
          include: {
            _count: { select: { questions: true, submissions: true } },
          },
        }),
        prisma.exam.count({ where: examWhere }),
        prisma.inVideoQuiz.findMany({
          where: quizWhere,
          take: parsedLimit,
          orderBy: { createdAt: 'desc' },
          include: {
            lesson: {
              select: {
                title: true,
                chapter: { select: { courseId: true } },
              },
            },
          },
        }),
      ]);

      return {
        exams: exams.map(formatExamRecord),
        quizzes: rawQuizzes.map(formatInVideoQuizSummary),
        totalCount,
        page: parsedPage,
        limit: parsedLimit,
      };
    }
  );

  // List authenticated student's exam submissions (or all for ADMIN)
  fastify.get(
    '/submissions',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Exams'],
        summary: 'List exam submissions',
        querystring: {
          type: 'object',
          properties: {
            examId: { type: 'string' },
            userId: { type: 'string' },
            status: { type: 'string' },
            page: { type: 'number', default: 1 },
            limit: { type: 'number', default: 20 },
          },
        },
      },
    },
    async (request) => {
      const {
        examId,
        userId: queryUserId,
        status,
        page = 1,
        limit = 20,
      } = request.query as {
        examId?: string;
        userId?: string;
        status?: string;
        page?: number;
        limit?: number;
      };

      const parsedPage = Math.max(1, Number(page) || 1);
      const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 20));
      const skip = (parsedPage - 1) * parsedLimit;

      const isAdmin = request.authUser!.role?.toUpperCase() === 'ADMIN';
      const where: any = {
        userId: isAdmin && queryUserId ? queryUserId : request.authUser!.id,
      };
      if (examId) where.examId = examId;
      if (status) {
        const upperStatus = status.toUpperCase();
        if ((Object.values(SubmissionStatus) as string[]).includes(upperStatus)) {
          where.status = upperStatus as SubmissionStatus;
        }
      }

      const [submissions, totalCount] = await Promise.all([
        prisma.examSubmission.findMany({
          where,
          skip,
          take: parsedLimit,
          orderBy: { createdAt: 'desc' },
          include: {
            exam: {
              select: {
                id: true,
                courseId: true,
                title: true,
                type: true,
                passScore: true,
                xpReward: true,
              },
            },
          },
        }),
        prisma.examSubmission.count({ where }),
      ]);

      return {
        submissions,
        totalCount,
        page: parsedPage,
        limit: parsedLimit,
      };
    }
  );

  // Get a single submission with answers & feedback
  fastify.get(
    '/submissions/:id',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Exams'],
        summary: 'Get single submission with scores and feedback',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const submission = await prisma.examSubmission.findUnique({
        where: { id },
        include: {
          exam: {
            include: {
              questions: { orderBy: { order: 'asc' } },
            },
          },
          answers: {
            include: { question: true },
          },
        },
      });

      if (!submission) {
        return reply.status(404).send({ error: 'SUBMISSION_NOT_FOUND', message: 'پاسخنامه مورد نظر یافت نشد' });
      }

      const isAdmin = request.authUser!.role?.toUpperCase() === 'ADMIN';
      if (submission.userId !== request.authUser!.id && !isAdmin) {
        return reply.status(403).send({ error: 'FORBIDDEN', message: 'دسترسی به این پاسخنامه مجاز نیست' });
      }

      if (!isAdmin && !submission.submittedAt) {
        return reply.status(409).send({ error: 'ATTEMPT_IN_PROGRESS' });
      }

      const answersByQuestion = new Map(
        (submission.answers || []).map((a) => [a.questionId, a])
      );
      const questions = submission.exam?.questions || [];
      const maxScore = questions.reduce((sum, q) => sum + (q.score || 1), 0);
      const studentScore = (submission.answers || []).reduce(
        (sum, a) => sum + (a.scoreAwarded || 0),
        0
      );

      const questionFeedbacks = questions.map((q) => {
        const ans = answersByQuestion.get(q.id);
        return {
          questionId: q.id,
          questionText: q.questionText,
          type: q.type,
          submissionType: q.submissionType,
          userAnswer: ans?.selectedOption || ans?.answerText || ans?.uploadedFileUrl || '',
          correctAnswer: q.correctAnswer ?? null,
          isCorrect: Boolean(ans?.isCorrect),
          earnedScore: ans?.scoreAwarded ?? 0,
          maxScore: q.score || 1,
          paperUrl: ans?.uploadedFileUrl ?? null,
          explanation: q.rubric ?? null,
        };
      });

      const result = {
        submissionId: submission.id,
        examId: submission.examId,
        examTitle: submission.exam?.title ?? '',
        studentScore,
        maxScore: maxScore > 0 ? maxScore : 100,
        percentage: submission.totalScore,
        totalScore: submission.totalScore,
        percentileRank: Math.min(99, Math.max(1, submission.totalScore)),
        passed: submission.isPassed,
        isPassed: submission.isPassed,
        bossDefeated: submission.bossDefeated,
        xpEarned: submission.isPassed ? (submission.exam?.xpReward ?? 0) : 0,
        gemsEarned: submission.bossDefeated ? 10 : 0,
        questionFeedbacks,
        summary: submission.feedback ?? null,
      };

      return {
        submission,
        result,
      };
    }
  );

  // Get In-video Quizzes for a lesson
  fastify.get(
    '/lessons/:lessonId/quizzes',
    {
      schema: {
        tags: ['Exams'],
        summary: 'Get all in-video quizzes for a lesson',
        params: {
          type: 'object',
          required: ['lessonId'],
          properties: { lessonId: { type: 'string' } },
        },
      },
    },
    async (request) => {
      const { lessonId } = request.params as { lessonId: string };
      const quizzes = await prisma.inVideoQuiz.findMany({
        where: { lessonId },
        orderBy: { timestampSec: 'asc' },
      });
      return { quizzes };
    }
  );

  // Admin/Instructor Create In-video Quiz
  fastify.post(
    '/lessons/:lessonId/quizzes',
    {
      preHandler: [requireRoles('ADMIN', 'SUPER_WRITER', 'WRITER'), requirePermission('exams.access')],
      schema: {
        tags: ['Exams'],
        summary: 'Create an in-video quiz checkpoint',
        params: {
          type: 'object',
          required: ['lessonId'],
          properties: { lessonId: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['timestampSec', 'question', 'options'],
          properties: {
            timestampSec: { type: 'number' },
            question: { type: 'string' },
            type: { type: 'string', default: 'MULTIPLE_CHOICE' },
            options: {
              type: 'array',
              items: {
                type: 'object',
                required: ['id', 'text', 'isCorrect'],
                properties: {
                  id: { type: 'string' },
                  text: { type: 'string' },
                  isCorrect: { type: 'boolean' },
                },
              },
            },
            explanation: { type: 'string' },
            xpReward: { type: 'number', default: 10 },
          },
        },
      },
    },
    async (request, reply) => {
      const { lessonId } = request.params as { lessonId: string };
      const body = request.body as any;

      const quiz = await prisma.inVideoQuiz.create({
        data: {
          lessonId,
          timestampSec: body.timestampSec,
          question: body.question,
          type: body.type || 'MULTIPLE_CHOICE',
          options: body.options,
          explanation: body.explanation || null,
          xpReward: body.xpReward || 10,
        },
      });

      return reply.status(201).send({ quiz });
    }
  );

  // Submit Answer & Scoring
  fastify.post(
    '/quizzes/:quizId/submit',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Exams'],
        summary: 'Submit quiz answer and calculate score / XP',
        params: {
          type: 'object',
          required: ['quizId'],
          properties: { quizId: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['selectedOptionId'],
          properties: {
            selectedOptionId: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      const { quizId } = request.params as { quizId: string };
      const { selectedOptionId } = request.body as { selectedOptionId: string };
      const userId = request.authUser!.id;

      const quiz = await prisma.inVideoQuiz.findUnique({
        where: { id: quizId },
      });

      if (!quiz) {
        return reply.status(404).send({ error: 'Quiz not found' });
      }

      const options = (quiz.options as Array<{ id: string; text: string; isCorrect: boolean }>) || [];
      const chosen = options.find((o) => o.id === selectedOptionId);
      const isCorrect = chosen?.isCorrect ?? false;
      const xpEarned = isCorrect ? quiz.xpReward : 0;

      const submission = await prisma.userInVideoAnswer.upsert({
        where: { userId_quizId: { userId, quizId } },
        update: {
          selectedOpt: selectedOptionId,
          isCorrect,
          xpEarned,
        },
        create: {
          userId,
          quizId,
          selectedOpt: selectedOptionId,
          isCorrect,
          xpEarned,
        },
      });

      return {
        isCorrect,
        xpEarned,
        explanation: quiz.explanation,
        submission,
      };
    }
  );

  // POST /api/v1/exams/submissions/:id/grade (Teacher & Admin Grading Studio)
  fastify.post(
    '/submissions/:id/grade',
    {
      preHandler: [requireRoles('ADMIN', 'SUPER_WRITER'), requirePermission('exams.access')],
      schema: {
        tags: ['Exams'],
        summary: 'Grade a student exam submission (Paper upload or descriptive test)',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['score'],
          properties: {
            score: { type: 'number' },
            feedback: { type: 'string' },
            isPassed: { type: 'boolean' },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { score, feedback, isPassed = score >= 75 } = request.body as {
        score: number;
        feedback?: string;
        isPassed?: boolean;
      };

      const existingSubmission = await prisma.examSubmission.findUnique({
        where: { id },
      });

      if (!existingSubmission) {
        return reply.status(404).send({ success: false, error: 'SUBMISSION_NOT_FOUND', message: 'پاسخنامه مورد نظر یافت نشد' });
      }
      if (!existingSubmission.submittedAt || existingSubmission.exitPenaltyApplied) {
        return reply.code(409).send({ error: 'SUBMISSION_NOT_GRADABLE', message: 'نمرهٔ این پاسخنامه قابل تغییر نیست.' });
      }

      const updatedSubmission = await prisma.examSubmission.update({
        where: { id },
        data: {
          totalScore: score,
          isPassed,
          feedback: feedback || null,
          status: 'GRADED',
        },
      });

      return {
        success: true,
        data: updatedSubmission,
      };
    }
  );

  // Get single exam detail with ordered questions (omits correctAnswer for students)
  fastify.get(
    '/:id',
    {
      preHandler: [optionalAuthenticate],
      schema: {
        tags: ['Exams'],
        summary: 'Get exam details and questions',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const exam = await prisma.exam.findUnique({
        where: { id },
        include: {
          questions: { orderBy: { order: 'asc' } },
          _count: { select: { questions: true, submissions: true } },
        },
      });

      if (!exam) {
        return reply.status(404).send({ error: 'EXAM_NOT_FOUND', message: 'آزمون مورد نظر یافت نشد' });
      }

      const role = request.authUser?.role?.toUpperCase() ?? '';
      const canSeeAnswers = ['ADMIN', 'SUPER_WRITER', 'WRITER'].includes(role);

      if (!canSeeAnswers && (!request.authUser || !(await canTakeExam(request.authUser.id, exam)))) {
        return reply.code(403).send({ error: 'EXAM_ACCESS_DENIED' });
      }
      const formattedQuestions = (exam.questions || []).map((q) => ({
        id: q.id,
        examId: q.examId,
        skillCategoryId: q.skillCategoryId,
        questionText: q.questionText,
        mediaUrl: q.mediaUrl,
        type: q.type,
        submissionType: q.submissionType,
        options: q.options ?? [],
        ...(canSeeAnswers ? { correctAnswer: q.correctAnswer } : {}),
        rubric: q.rubric,
        score: q.score,
        damagePoints: q.damagePoints,
        order: q.order,
      }));

      return {
        exam: {
          ...formatExamRecord(exam),
          questions: formattedQuestions,
        },
      };
    }
  );

  // Start or resume an exam session for the authenticated student
  fastify.post(
    '/:id/start',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Exams'],
        summary: 'Start an exam session for student',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const userId = request.authUser!.id;

      const exam = await prisma.exam.findUnique({ where: { id } });
      if (!exam) {
        return reply.status(404).send({ error: 'EXAM_NOT_FOUND', message: 'آزمون مورد نظر یافت نشد' });
      }

      if (!(await canTakeExam(userId, exam))) return reply.code(403).send({ error: 'EXAM_ACCESS_DENIED' });
      const submission = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT id FROM "User" WHERE id = ${userId} FOR NO KEY UPDATE
        `;
        const active = await tx.examSubmission.findFirst({
          where: { examId: id, userId, submittedAt: null },
          orderBy: { startedAt: 'desc' },
        });
        if (active) return active;

        const bossPool = Object.values(PredefinedBossType);
        const diffPool = Object.values(ExamDifficulty);
        const assignedBoss = exam.isRandomBoss
          ? bossPool[Math.floor(Math.random() * bossPool.length)]
          : exam.bossType;
        const assignedDiff = exam.isRandomDiff
          ? diffPool[Math.floor(Math.random() * diffPool.length)]
          : exam.difficulty;

        return tx.examSubmission.create({
          data: {
            examId: id,
            userId,
            assignedBoss,
            assignedDiff,
          },
        });
      });

      return {
        submissionId: submission.id,
        examId: exam.id,
        startedAt: submission.startedAt.toISOString(),
        durationMin: exam.durationMin,
        assignedBoss: submission.assignedBoss,
        assignedDiff: submission.assignedDiff,
      };
    }
  );

  // Record each background transition once for the student's active submission.
  fastify.post<{ Params: { id: string }; Body: { eventId: string; occurredAt: string } }>(
    '/submissions/:id/exits',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Exams'],
        summary: 'Record a student leaving the foreground during an exam',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          required: ['eventId', 'occurredAt'],
          properties: {
            eventId: { type: 'string', format: 'uuid' },
            occurredAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
    async (request, reply) => {
      const submissionId = request.params.id;
      const { eventId, occurredAt } = request.body;
      const recorded = await prisma.$transaction(async (tx) => {
        const submission = await lockExamSubmission(tx, submissionId);
        if (submission?.userId !== request.authUser!.id) return false;
        if (!submission.submittedAt) {
          await tx.examExitEvent.createMany({
            data: [{ submissionId, eventId, occurredAt: new Date(occurredAt) }],
            skipDuplicates: true,
          });
        }
        return true;
      });
      if (!recorded) return reply.code(404).send({ error: 'SUBMISSION_NOT_FOUND' });
      return reply.code(204).send();
    },
  );

  // Submit exam answers, grade objective questions, and grant XP when passed
  fastify.post(
    '/:id/submit',
    {
      preHandler: [authenticate],
      schema: {
        tags: ['Exams'],
        summary: 'Submit exam answers for grading',
        params: {
          type: 'object',
          required: ['id'],
          properties: { id: { type: 'string' } },
        },
        body: {
          type: 'object',
          properties: {
            submissionId: { type: 'string' },
            examSessionId: { type: 'string' },
            submissionToken: { type: 'string' },
            paperAttachmentUrl: { type: 'string' },
            timeSpentSeconds: { type: 'number' },
            answers: {
              type: 'array',
              default: [],
              items: {
                type: 'object',
                properties: {
                  questionId: { type: 'string' },
                  selectedOption: { type: 'string' },
                  answer: { type: 'string' },
                  answerText: { type: 'string' },
                  uploadedFileUrl: { type: 'string' },
                },
              },
            },
          },
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const userId = request.authUser!.id;
      const body = (request.body as any) || {};
      const rawAnswers: any[] = Array.isArray(body.answers) ? body.answers : [];
      const paperAttachmentUrl: string | undefined = body.paperAttachmentUrl;
      const headerToken =
        (request.headers['idempotency-key'] as string | undefined) ||
        (request.headers['x-submission-token'] as string | undefined);
      const submissionToken: string | undefined = body.submissionToken || headerToken;
      const rawSubId: string | undefined = body.submissionId || body.examSessionId;
      const initialSubmissionId: string | undefined =
        rawSubId && rawSubId !== id ? rawSubId : body.submissionId;

      const tokenCacheKey = submissionToken ? `${userId}:${id}:${submissionToken}` : null;
      const subFlightKey = initialSubmissionId ? `${userId}:${id}:sub:${initialSubmissionId}` : null;
      const activeFlightKey = !tokenCacheKey && !subFlightKey ? `${userId}:${id}:active` : null;

      const flightKeys: string[] = [];
      if (tokenCacheKey) flightKeys.push(tokenCacheKey);
      if (subFlightKey) flightKeys.push(subFlightKey);
      if (activeFlightKey) flightKeys.push(activeFlightKey);

      for (const key of flightKeys) {
        const existingFlight = inFlightSubmissions.get(key);
        if (existingFlight) {
          const replay = buildReplayOutcome(await existingFlight);
          if (replay.statusCode !== 200) {
            return reply.status(replay.statusCode).send(replay.payload);
          }
          return replay.payload;
        }
      }

      let selfPromise!: Promise<{ statusCode: number; payload: any }>;

      const executeSubmission = async (): Promise<{ statusCode: number; payload: any }> => {
        let submissionId: string | undefined = initialSubmissionId;

        const exam = await prisma.exam.findUnique({
          where: { id },
          include: {
            questions: { orderBy: { order: 'asc' } },
          },
        });

        if (!exam) {
          return {
            statusCode: 404,
            payload: { error: 'EXAM_NOT_FOUND', message: 'آزمون مورد نظر یافت نشد' },
          };
        }

        if (!(await canTakeExam(userId, exam))) {
          return { statusCode: 403, payload: { error: 'EXAM_ACCESS_DENIED' } };
        }
        if (!submissionId && tokenCacheKey) {
          submissionId = submissionTokenCache.get(tokenCacheKey);
          if (!submissionId && submissionToken && submissionToken.startsWith(`${id}:`)) {
            const candidateId = submissionToken.slice(id.length + 1);
            if (candidateId && candidateId !== 'no-session') {
              submissionId = candidateId;
            }
          }
        }

        let existingSubmission = submissionId
          ? await prisma.examSubmission.findUnique({
              where: { id: submissionId },
              include: { answers: true },
            })
          : null;

        if (existingSubmission) {
          if (
            existingSubmission.userId !== userId &&
            request.authUser!.role?.toUpperCase() !== 'ADMIN'
          ) {
            return {
              statusCode: 403,
              payload: { error: 'FORBIDDEN', message: 'دسترسی غیرمجاز به پاسخنامه' },
            };
          }
          if (existingSubmission.examId !== id) {
            return {
              statusCode: 400,
              payload: { error: 'EXAM_MISMATCH', message: 'پاسخنامه متعلق به این آزمون نیست' },
            };
          }
          if (existingSubmission.submittedAt !== null) {
            const questions = exam.questions || [];
            const existingAnswersByQ = new Map(
              (existingSubmission.answers || []).map((a) => [a.questionId, a])
            );
            const maxScore = questions.reduce((sum, q) => sum + (q.score || 1), 0);
            const studentScore = (existingSubmission.answers || []).reduce(
              (sum, a) => sum + (a.scoreAwarded || 0),
              0
            );
            const questionFeedbacks = questions.map((q) => {
              const ans = existingAnswersByQ.get(q.id);
              return {
                questionId: q.id,
                questionText: q.questionText,
                type: q.type,
                submissionType: q.submissionType,
                userAnswer: ans?.selectedOption || ans?.answerText || ans?.uploadedFileUrl || '',
                correctAnswer: q.correctAnswer ?? null,
                isCorrect: Boolean(ans?.isCorrect),
                earnedScore: ans?.scoreAwarded ?? 0,
                maxScore: q.score || 1,
                paperUrl: ans?.uploadedFileUrl ?? null,
                explanation: q.rubric ?? null,
              };
            });
            return {
              statusCode: 200,
              payload: {
                submission: existingSubmission,
                result: {
                  submissionId: existingSubmission.id,
                  examId: exam.id,
                  examTitle: exam.title,
                  studentScore,
                  maxScore: maxScore > 0 ? maxScore : 100,
                  percentage: existingSubmission.totalScore,
                  totalScore: existingSubmission.totalScore,
                  percentileRank: Math.min(99, Math.max(1, existingSubmission.totalScore)),
                  passed: existingSubmission.isPassed,
                  isPassed: existingSubmission.isPassed,
                  bossDefeated: existingSubmission.bossDefeated,
                  xpEarned: 0,
                  gemsEarned: 0,
                  questionFeedbacks,
                  summary: existingSubmission.feedback ?? null,
                },
                totalScore: existingSubmission.totalScore,
                isPassed: existingSubmission.isPassed,
                bossDefeated: existingSubmission.bossDefeated,
                xpEarned: 0,
              },
            };
          }
        }

        if (!existingSubmission) {
          existingSubmission = await prisma.examSubmission.findFirst({
            where: { examId: id, userId, submittedAt: null },
            orderBy: { startedAt: 'desc' },
            include: { answers: true },
          });
        }

        if (!existingSubmission) {
          existingSubmission = await prisma.examSubmission.create({
            data: {
              examId: id,
              userId,
              assignedBoss: exam.bossType,
              assignedDiff: exam.difficulty,
            },
            include: { answers: true },
          });
        }

        const resolvedSubKey = `${userId}:${id}:sub:${existingSubmission.id}`;
        if (!flightKeys.includes(resolvedSubKey)) {
          const existingSubFlight = inFlightSubmissions.get(resolvedSubKey);
          if (existingSubFlight && existingSubFlight !== selfPromise) {
            return buildReplayOutcome(await existingSubFlight);
          }
          flightKeys.push(resolvedSubKey);
          inFlightSubmissions.set(resolvedSubKey, selfPromise);
        }

        const answerMap = new Map<string, any>();
        // After the server deadline only answers saved before expiry may count.
        const deadline = exam.durationMin > 0 ? existingSubmission.startedAt.getTime() + exam.durationMin * 60_000 : Infinity;
        const expired = Date.now() >= deadline;
        const acceptedAnswers = expired ? existingSubmission.answers : rawAnswers;
        for (const item of acceptedAnswers) {
          if (item && item.questionId != null) {
            answerMap.set(String(item.questionId), item);
          }
        }

        const questions = exam.questions || [];
        let totalPossibleScore = 0;
        let earnedScore = 0;
        let hasManualQuestions = false;

        const questionFeedbacks: any[] = [];
        const answerRecords: Array<{
          questionId: string;
          selectedOption: string | null;
          answerText: string | null;
          uploadedFileUrl: string | null;
          scoreAwarded: number;
          isCorrect: boolean | null;
        }> = [];

        for (const q of questions) {
          const maxScore = q.score || 1;
          totalPossibleScore += maxScore;

          const submitted = answerMap.get(q.id);
          const rawTextValue =
            submitted?.selectedOption ??
            submitted?.answer ??
            submitted?.answerText ??
            null;
          const normalizedText =
            rawTextValue != null ? String(rawTextValue) : null;
          const uploadedUrl =
            submitted?.uploadedFileUrl ??
            (q.submissionType === SubmissionType.PAPER_UPLOAD ? paperAttachmentUrl : undefined) ??
            null;

          const isManual =
            q.submissionType === SubmissionType.PAPER_UPLOAD ||
            q.type === QuestionType.DESCRIPTIVE;

          let isCorrect: boolean | null = null;
          let scoreAwarded = 0;

          if (isManual) {
            hasManualQuestions = true;
          } else {
            isCorrect = isObjectiveAnswerCorrect(q, normalizedText);
            scoreAwarded = isCorrect ? maxScore : 0;
            earnedScore += scoreAwarded;
          }

          answerRecords.push({
            questionId: q.id,
            selectedOption: q.type === QuestionType.SHORT_ANSWER ? null : normalizedText,
            answerText: q.type === QuestionType.SHORT_ANSWER || q.type === QuestionType.DESCRIPTIVE ? normalizedText : null,
            uploadedFileUrl: uploadedUrl,
            scoreAwarded,
            isCorrect,
          });

          questionFeedbacks.push({
            questionId: q.id,
            questionText: q.questionText,
            type: q.type,
            submissionType: q.submissionType,
            userAnswer: normalizedText || uploadedUrl || '',
            correctAnswer: q.correctAnswer ?? null,
            isCorrect: Boolean(isCorrect),
            earnedScore: scoreAwarded,
            maxScore,
            paperUrl: uploadedUrl,
            explanation: q.rubric ?? null,
          });
        }

        const resolvedSubmissionId = existingSubmission.id;
        const finalization = await prisma.$transaction(async (tx) => {
          const locked = await lockExamSubmission(tx, resolvedSubmissionId);
          if (!locked || locked.submittedAt) return null;
          const exitPenaltyApplied = (await tx.examExitEvent.count({
            where: { submissionId: resolvedSubmissionId },
          })) > MAX_EXAM_EXITS;
          if (exitPenaltyApplied) earnedScore = 0;

          const percentage = totalPossibleScore > 0
            ? Math.round((earnedScore / totalPossibleScore) * 1000) / 10
            : 0;
          const needsManualGrading = hasManualQuestions && !exitPenaltyApplied;
          const isPassed = !exitPenaltyApplied && !needsManualGrading && percentage >= exam.passScore;
          const feedback = exitPenaltyApplied
            ? exitPenaltyFeedback
            : needsManualGrading
              ? 'پاسخنامه با موفقیت ثبت شد و در انتظار تصحیح استاد است.'
              : isPassed
                ? 'تبریک! آزمون با موفقیت پشت سر گذاشته شد.'
                : 'نمره حد نصاب کسب نشد. مرور درس‌ها و تلاش مجدد پیشنهاد می‌شود.';

          for (const rec of answerRecords) {
            const answer = { ...rec, scoreAwarded: exitPenaltyApplied ? 0 : rec.scoreAwarded };
            await tx.questionAnswer.upsert({
              where: {
                submissionId_questionId: {
                  submissionId: resolvedSubmissionId,
                  questionId: rec.questionId,
                },
              },
              update: answer,
              create: { ...answer, submissionId: resolvedSubmissionId },
            });
          }

          let rewards = { xp: 0, gems: 0 };
          if (isPassed) {
            const priorPass = await tx.examSubmission.findFirst({
              where: { userId, examId: exam.id, isPassed: true, submittedAt: { not: null } },
              select: { id: true },
            });
            const claim = await tx.learningClaim.createMany({
              data: { userId, key: 'exam:' + exam.id },
              skipDuplicates: true,
            });
            if (!priorPass && claim.count) {
              rewards = await grantRewards({
                userId,
                xpReward: exam.xpReward,
                gemsReward: exam.type === ExamType.BOSS_BATTLE ? 10 : 0,
              }, tx);
            }
          }
          const submission = await tx.examSubmission.update({
            where: { id: resolvedSubmissionId },
            data: {
              totalScore: percentage,
              isPassed,
              bossDefeated: exam.type === ExamType.BOSS_BATTLE && isPassed,
              status: needsManualGrading ? SubmissionStatus.PENDING_REVIEW : SubmissionStatus.AUTO_GRADED,
              feedback,
              exitPenaltyApplied,
              submittedAt: new Date(),
            },
          });
          return { submission, rewards };
        });

        if (!finalization) {
          return {
            statusCode: 409,
            payload: { error: 'SUBMISSION_ALREADY_FINALIZED', message: 'این پاسخنامه قبلاً ثبت شده است.' },
          };
        }
        const { submission: updatedSubmission, rewards } = finalization;
        const { totalScore: percentage, isPassed, bossDefeated, feedback, exitPenaltyApplied } = updatedSubmission;
        const { xp: xpEarned, gems: gemsEarned } = rewards;
        if (exitPenaltyApplied) {
          for (const item of questionFeedbacks) item.earnedScore = 0;
        }

        if (tokenCacheKey) {
          rememberSubmissionToken(tokenCacheKey, updatedSubmission.id);
        }

        const result = {
          submissionId: updatedSubmission.id,
          examId: exam.id,
          examTitle: exam.title,
          studentScore: earnedScore,
          maxScore: totalPossibleScore > 0 ? totalPossibleScore : 100,
          percentage,
          totalScore: percentage,
          percentileRank: Math.min(99, Math.max(1, percentage)),
          passed: isPassed,
          isPassed,
          bossDefeated,
          xpEarned,
          gemsEarned,
          questionFeedbacks,
          summary: feedback,
        };

        return {
          statusCode: 200,
          payload: {
            submission: updatedSubmission,
            result,
            totalScore: percentage,
            isPassed,
            bossDefeated,
            xpEarned,
          },
        };
      };

      selfPromise = executeSubmission();
      for (const key of flightKeys) {
        inFlightSubmissions.set(key, selfPromise);
      }
      try {
        const outcome = await selfPromise;
        if (outcome.statusCode !== 200) {
          return reply.status(outcome.statusCode).send(outcome.payload);
        }
        return outcome.payload;
      } finally {
        for (const key of flightKeys) {
          if (inFlightSubmissions.get(key) === selfPromise) {
            inFlightSubmissions.delete(key);
          }
        }
      }
    }
  );
};
