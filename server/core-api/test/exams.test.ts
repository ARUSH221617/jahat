import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { ExamDifficulty, ExamType, QuestionType, SubmissionStatus, SubmissionType } from '@prisma/client';
import { prisma } from '../src/database/index.js';
import { examRoutes, isObjectiveAnswerCorrect } from '../src/modules/exams/exams.routes.js';

describe('Exams Grading & Routes', () => {
  const originalInternalKey = process.env.INTERNAL_SERVICE_KEY;
  const restoreList: Array<() => void> = [];

  function stubPrisma<T extends object, K extends keyof T>(target: T, key: K, impl: T[K]) {
    const original = target[key];
    const fn = mock.fn(impl as (...args: any[]) => any);
    (target as any)[key] = fn;
    restoreList.push(() => {
      (target as any)[key] = original;
    });
    return fn;
  }

  afterEach(() => {
    while (restoreList.length > 0) {
      restoreList.pop()!();
    }
    mock.restoreAll();
    if (originalInternalKey === undefined) {
      delete process.env.INTERNAL_SERVICE_KEY;
    } else {
      process.env.INTERNAL_SERVICE_KEY = originalInternalKey;
    }
  });

  it('isObjectiveAnswerCorrect handles MULTIPLE_CHOICE, TRUE_FALSE, and rejects PAPER_UPLOAD/DESCRIPTIVE/blank', () => {
    const mcq = {
      type: QuestionType.MULTIPLE_CHOICE,
      submissionType: SubmissionType.ONLINE_TEST,
      options: [
        { id: 'A', text: 'انتگرال' },
        { id: 'B', text: 'مشتق' },
      ],
      correctAnswer: 'A',
    };
    assert.equal(isObjectiveAnswerCorrect(mcq, 'A'), true);
    assert.equal(isObjectiveAnswerCorrect(mcq, 'a'), true);
    assert.equal(isObjectiveAnswerCorrect(mcq, 'انتگرال'), true);
    assert.equal(isObjectiveAnswerCorrect(mcq, 'B'), false);
    assert.equal(isObjectiveAnswerCorrect(mcq, '   '), false);

    const tf = {
      type: QuestionType.TRUE_FALSE,
      submissionType: SubmissionType.ONLINE_TEST,
      correctAnswer: 'صحیح',
    };
    assert.equal(isObjectiveAnswerCorrect(tf, 'true'), true);
    assert.equal(isObjectiveAnswerCorrect(tf, 'درست'), true);
    assert.equal(isObjectiveAnswerCorrect(tf, 'غلط'), false);
    assert.equal(isObjectiveAnswerCorrect(tf, 'false'), false);

    assert.equal(
      isObjectiveAnswerCorrect(
        {
          type: QuestionType.MULTIPLE_CHOICE,
          submissionType: SubmissionType.PAPER_UPLOAD,
          correctAnswer: 'A',
        },
        'A'
      ),
      false
    );
    assert.equal(
      isObjectiveAnswerCorrect(
        {
          type: QuestionType.DESCRIPTIVE,
          submissionType: SubmissionType.ONLINE_TEST,
          correctAnswer: 'پاسخ',
        },
        'پاسخ'
      ),
      false
    );
  });

  it('GET / lists exams and in-video quizzes with formatted metadata', async () => {
    const now = new Date('2026-01-15T10:00:00.000Z');
    stubPrisma(prisma.exam, 'findMany', (async () => [
      {
        id: 'exam-1',
        courseId: 'course-1',
        title: 'آزمون فصل اول',
        description: 'مفاهیم پایه',
        type: ExamType.QUIZ,
        difficulty: ExamDifficulty.MEDIUM,
        bossType: null,
        durationMin: 20,
        passScore: 70,
        xpReward: 100,
        createdAt: now,
        updatedAt: now,
        _count: { questions: 2, submissions: 5 },
      },
    ]) as any);
    stubPrisma(prisma.exam, 'count', (async () => 1) as any);
    stubPrisma(prisma.inVideoQuiz, 'findMany', (async () => [
      {
        id: 'ivq-1',
        lessonId: 'lesson-1',
        question: 'سوال حین ویدیو',
        type: 'MULTIPLE_CHOICE',
        timestampSec: 45,
        xpReward: 15,
        createdAt: now,
        lesson: { title: 'درس ۱', chapter: { courseId: 'course-1' } },
      },
    ]) as any);

    const app = Fastify();
    await app.register(examRoutes);

    const res = await app.inject({
      method: 'GET',
      url: '/?courseId=course-1&page=1&limit=10',
    });

    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.totalCount, 1);
    assert.equal(body.exams[0].id, 'exam-1');
    assert.equal(body.exams[0].durationMinutes, 20);
    assert.equal(body.quizzes[0].id, 'ivq-1');
    assert.equal(body.quizzes[0].courseId, 'course-1');

    await app.close();
  });

  it('POST /:id/submit auto-grades boss exam and grants XP/gems via mocked Prisma', async () => {
    process.env.INTERNAL_SERVICE_KEY = 'test-internal-key';

    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'student-1',
      mobile: '09121112233',
      role: 'USER',
      name: 'Sara',
    })) as any);

    stubPrisma(prisma.order, 'findFirst', (async () => ({ id: 'enrolled' })) as any);
    stubPrisma(prisma.roadmapNode, 'findMany', (async () => []) as any);
    stubPrisma(prisma.exam, 'findUnique', (async () => ({
      id: 'boss-exam-1',
      courseId: 'course-1',
      title: 'نبرد باس فصل ۱',
      type: ExamType.BOSS_BATTLE,
      difficulty: ExamDifficulty.HARD,
      bossType: null,
      passScore: 60,
      xpReward: 150,
      questions: [
        {
          id: 'q-1',
          questionText: '۲ + ۲؟',
          type: QuestionType.MULTIPLE_CHOICE,
          submissionType: SubmissionType.ONLINE_TEST,
          options: [{ id: 'A', text: '۴' }, { id: 'B', text: '۵' }],
          correctAnswer: 'A',
          score: 2,
          rubric: 'جمع ساده',
          order: 1,
        },
        {
          id: 'q-2',
          questionText: 'آب در ۱۰۰ درجه می‌جوشد',
          type: QuestionType.TRUE_FALSE,
          submissionType: SubmissionType.ONLINE_TEST,
          options: [],
          correctAnswer: 'true',
          score: 2,
          rubric: null,
          order: 2,
        },
      ],
    })) as any);

    stubPrisma(prisma.examSubmission, 'findFirst', (async () => null) as any);
    stubPrisma(prisma.examSubmission, 'create', (async () => ({
      id: 'sub-100',
      examId: 'boss-exam-1',
      userId: 'student-1',
      submittedAt: null,
      answers: [],
    })) as any);

    const upsertedAnswers: any[] = [];
    const petUpsertMock = stubPrisma(prisma.petState, 'upsert', (async (args: any) => args.create) as any);
    stubPrisma(prisma, '$transaction', (async (fn: any) => {
      const fakeTx = {
        $queryRaw: async () => [{ userId: 'student-1', submittedAt: null }],
        examExitEvent: { count: async () => 1 },
        learningClaim: { createMany: async () => ({ count: 1 }) },
        petState: { upsert: prisma.petState.upsert, update: async () => ({}) },
        questionAnswer: {
          upsert: async (args: any) => {
            upsertedAnswers.push(args.create);
            return args.create;
          },
        },
        examSubmission: {
          findFirst: async () => null,
          update: async (args: any) => ({
            id: 'sub-100',
            examId: 'boss-exam-1',
            userId: 'student-1',
            ...args.data,
          }),
        },
      };
      return fn(fakeTx);
    }) as any);

    const app = Fastify();
    await app.register(fastifyJwt, { secret: 'test-jwt-secret' });
    await app.register(examRoutes);

    const res = await app.inject({
      method: 'POST',
      url: '/boss-exam-1/submit',
      headers: {
        'x-internal-service-key': 'test-internal-key',
        'x-user-id': 'student-1',
      },
      payload: {
        answers: [
          { questionId: 'q-1', selectedOption: '۴' },
          { questionId: 'q-2', selectedOption: 'صحیح' },
        ],
      },
    });

    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.totalScore, 100);
    assert.equal(body.isPassed, true);
    assert.equal(body.bossDefeated, true);
    assert.equal(body.xpEarned, 150);
    assert.equal(body.result.gemsEarned, 10);
    assert.equal(upsertedAnswers.length, 2);
    assert.equal(petUpsertMock.mock.callCount(), 1);

    await app.close();
  });

  it('POST /submissions/:id/grade rejects unsubmitted or exit-penalized submissions with 409 and grades valid ones', async () => {
    process.env.INTERNAL_SERVICE_KEY = 'test-internal-key';

    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'admin-1',
      mobile: '09120000000',
      role: 'ADMIN',
      name: 'Admin',
    })) as any);

    const app = Fastify();
    await app.register(fastifyJwt, { secret: 'test-jwt-secret' });
    await app.register(examRoutes);

    // Penalized submission -> 409
    stubPrisma(prisma.examSubmission, 'findUnique', (async () => ({
      id: 'sub-penalized',
      submittedAt: new Date(),
      exitPenaltyApplied: true,
    })) as any);

    const conflictRes = await app.inject({
      method: 'POST',
      url: '/submissions/sub-penalized/grade',
      headers: {
        'x-internal-service-key': 'test-internal-key',
        'x-user-id': 'admin-1',
      },
      payload: { score: 85, feedback: 'خوب' },
    });
    assert.equal(conflictRes.statusCode, 409);

    // Gradable submission -> 200
    stubPrisma(prisma.examSubmission, 'findUnique', (async () => ({
      id: 'sub-ready',
      submittedAt: new Date(),
      exitPenaltyApplied: false,
    })) as any);
    stubPrisma(prisma.examSubmission, 'update', (async (args: any) => ({
      id: 'sub-ready',
      ...args.data,
    })) as any);

    const okRes = await app.inject({
      method: 'POST',
      url: '/submissions/sub-ready/grade',
      headers: {
        'x-internal-service-key': 'test-internal-key',
        'x-user-id': 'admin-1',
      },
      payload: { score: 90, feedback: 'عالی' },
    });
    assert.equal(okRes.statusCode, 200);
    const body = okRes.json();
    assert.equal(body.success, true);
    assert.equal(body.data.status, SubmissionStatus.GRADED);
    assert.equal(body.data.totalScore, 90);
    assert.equal(body.data.isPassed, true);

    await app.close();
  });
});
