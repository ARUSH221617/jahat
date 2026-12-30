import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { prisma } from '../../src/database/index.js';
import { examRoutes } from '../../src/modules/exams/exams.routes.js';

const activeRestorers: Array<() => void> = [];

function stubMethod<T extends object, K extends keyof T>(
  target: T,
  key: K,
  impl: (...args: any[]) => any
) {
  const original = target[key];
  const fn = mock.fn(impl);
  (target as any)[key] = fn;
  activeRestorers.push(() => {
    (target as any)[key] = original;
  });
  return fn;
}

function restoreStubs() {
  while (activeRestorers.length > 0) {
    activeRestorers.pop()?.();
  }
  mock.restoreAll();
}

const INTERNAL_KEY = 'exams-route-test-key';

const headersFor = (userId: string, role = 'USER') => ({
  'x-internal-service-key': INTERNAL_KEY,
  'x-user-id': userId,
  'x-user-role': role,
});

async function buildApp() {
  process.env.INTERNAL_SERVICE_KEY = INTERNAL_KEY;
  const app = Fastify();
  await app.register(examRoutes, { prefix: '/api/v1/exams' });
  return app;
}

describe('Exams routes (/api/v1/exams)', () => {
  beforeEach(() => {
    stubMethod(prisma, '$transaction', async (work) => work(prisma));
    stubMethod(prisma, '$queryRaw', async () => [{ userId: 'student_1', submittedAt: null }]);
    stubMethod(prisma.examExitEvent, 'count', async () => 0);
  });
  afterEach(restoreStubs);

  it('records a student exit once and rejects reports for another student', async () => {
    const events = new Map<string, Date>();
    stubMethod(prisma.examExitEvent, 'createMany', async ({ data, skipDuplicates }) => {
      const [event] = data;
      assert.equal(skipDuplicates, true);
      if (!events.has(event.eventId)) events.set(event.eventId, event.occurredAt);
    });
    const app = await buildApp();
    const request = {
      method: 'POST' as const,
      url: '/api/v1/exams/submissions/sub_1/exits',
      payload: {
        eventId: 'a03971ad-a3ee-4bbe-84a2-63d5436d78c9',
        occurredAt: '2026-12-30T10:00:00.000Z',
      },
    };
    for (let retry = 0; retry < 2; retry++) {
      const response = await app.inject({ ...request, headers: headersFor('student_1') });
      assert.equal(response.statusCode, 204);
    }
    const response = await app.inject({ ...request, headers: headersFor('student_2') });
    assert.equal(response.statusCode, 404);
    assert.equal(events.size, 1);
    assert.equal(events.get(request.payload.eventId)?.toISOString(), request.payload.occurredAt);
    await app.close();
  });

  it('GET / returns exams with durationMin+durationMinutes and quizzes with courseId+title+updatedAt', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    stubMethod(prisma.exam, 'findMany', async () => [
      {
        id: 'exam_1',
        courseId: 'course_1',
        title: 'آزمون ورد',
        description: 'توضیح',
        type: 'MINI_EXAM',
        difficulty: 'EASY',
        bossType: null,
        durationMin: 20,
        passScore: 60,
        xpReward: 100,
        createdAt: now,
        updatedAt: now,
        _count: { questions: 2, submissions: 1 },
      },
    ]);
    stubMethod(prisma.exam, 'count', async () => 1);
    stubMethod(prisma.inVideoQuiz, 'findMany', async () => [
      {
        id: 'quiz_1',
        lessonId: 'lesson_1',
        timestampSec: 120,
        question: 'کدام تب؟',
        type: 'MULTIPLE_CHOICE',
        xpReward: 15,
        createdAt: now,
        lesson: {
          title: 'جلسه اول',
          chapter: { courseId: 'course_1' },
        },
      },
    ]);

    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/exams?difficulty=BOSS' });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.totalCount, 1);
    assert.equal(body.page, 1);
    assert.equal(body.limit, 20);
    assert.equal(body.exams[0].durationMin, 20);
    assert.equal(body.exams[0].durationMinutes, 20);
    assert.ok(body.exams[0].startTime);
    assert.ok(body.exams[0].endTime);
    assert.equal(body.quizzes[0].courseId, 'course_1');
    assert.equal(body.quizzes[0].title, 'کدام تب؟');
    assert.equal(body.quizzes[0].updatedAt, now.toISOString());
    await app.close();
  });

  it('GET /:id omits correctAnswer for students and includes it for ADMIN', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.exam, 'findUnique', async () => ({
      id: 'exam_1',
      courseId: 'course_1',
      title: 'آزمون ورد',
      description: null,
      type: 'MINI_EXAM',
      difficulty: 'EASY',
      bossType: null,
      durationMin: 15,
      passScore: 60,
      xpReward: 80,
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q_1',
          examId: 'exam_1',
          skillCategoryId: null,
          questionText: 'کلید ذخیره؟',
          mediaUrl: null,
          type: 'MULTIPLE_CHOICE',
          submissionType: 'IN_APP_INPUT',
          options: ['Ctrl + S', 'Ctrl + P'],
          correctAnswer: 'Ctrl + S',
          rubric: null,
          score: 1,
          damagePoints: 25,
          order: 1,
        },
      ],
      _count: { questions: 1, submissions: 0 },
    }));

    const app = await buildApp();
    const studentRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams/exam_1',
      headers: headersFor('student_1', 'USER'),
    });
    assert.equal(studentRes.statusCode, 200);
    assert.equal(studentRes.json().exam.questions[0].correctAnswer, undefined);

    const adminRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams/exam_1',
      headers: headersFor('admin_1', 'ADMIN'),
    });
    assert.equal(adminRes.statusCode, 200);
    assert.equal(adminRes.json().exam.questions[0].correctAnswer, 'Ctrl + S');
    await app.close();
  });

  for (const exitCount of [3, 4]) {
    it(`grades and grants rewards idempotently with ${exitCount} recorded exits`, async () => {
      const penalized = exitCount > 3;
      stubMethod(prisma.examExitEvent, 'count', async () => exitCount);
      const now = new Date('2026-10-01T10:00:00.000Z');
      let submittedRecord: any = null;
      stubMethod(prisma.user, 'findUnique', async () => null);
      stubMethod(prisma.exam, 'findUnique', async () => ({
        id: 'exam_boss',
        courseId: 'course_1',
        title: 'نبرد گولم',
        description: null,
        type: 'BOSS_BATTLE',
        difficulty: 'MEDIUM',
        isRandomDiff: false,
        bossType: 'MATH_GOLEM',
        isRandomBoss: false,
        durationMin: 25,
        passScore: 50,
        xpReward: 250,
        createdAt: now,
        updatedAt: now,
        questions: [
          {
            id: 'q_1',
            examId: 'exam_boss',
            questionText: '2 + 2 = 4?',
            type: 'TRUE_FALSE',
            submissionType: 'IN_APP_INPUT',
            options: ['درست', 'نادرست'],
            correctAnswer: 'true',
            rubric: null,
            score: 2,
            damagePoints: 50,
            order: 1,
          },
        ],
      }));

      stubMethod(prisma.examSubmission, 'findFirst', async () => null);
      stubMethod(prisma.examSubmission, 'create', async (args: any) => ({
        id: 'sub_1',
        examId: args.data.examId,
        userId: args.data.userId,
        assignedBoss: args.data.assignedBoss,
        assignedDiff: args.data.assignedDiff,
        totalScore: 0,
        isPassed: false,
        bossDefeated: false,
        status: 'PENDING_REVIEW',
        feedback: null,
        startedAt: now,
        submittedAt: null,
        answers: [],
      }));
      stubMethod(prisma.examSubmission, 'findUnique', async () => submittedRecord);
      stubMethod(prisma.questionAnswer, 'upsert', async () => ({}));
      stubMethod(prisma.examSubmission, 'update', async (args: any) => {
        submittedRecord = {
          id: 'sub_1',
          examId: 'exam_boss',
          userId: 'student_1',
          assignedBoss: 'MATH_GOLEM',
          assignedDiff: 'MEDIUM',
          ...args.data,
          startedAt: now,
          answers: [
            {
              questionId: 'q_1',
              selectedOption: 'درست',
              scoreAwarded: penalized ? 0 : 2,
              isCorrect: true,
            },
          ],
        };
        return submittedRecord;
      });
      const petUpsert = stubMethod(prisma.petState, 'upsert', async () => ({}));

      const app = await buildApp();
      const startRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_boss/start',
        headers: headersFor('student_1', 'USER'),
      });
      assert.equal(startRes.statusCode, 200);
      assert.equal(startRes.json().submissionId, 'sub_1');
      assert.equal(startRes.json().durationMin, 25);

      const submitRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_boss/submit',
        headers: headersFor('student_1', 'USER'),
        payload: {
          submissionId: 'sub_1',
          submissionToken: 'tok-abc',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      });
      assert.equal(submitRes.statusCode, 200);
      const submitBody = submitRes.json();
      assert.equal(submitBody.isPassed, !penalized);
      assert.equal(submitBody.bossDefeated, !penalized);
      assert.equal(submitBody.xpEarned, penalized ? 0 : 250);
      assert.equal(submitBody.result.studentScore, penalized ? 0 : 2);
      assert.equal(submitBody.result.totalScore, penalized ? 0 : 100);
      assert.equal(submitBody.submission.exitPenaltyApplied, penalized);
      assert.equal(petUpsert.mock.callCount(), penalized ? 0 : 1);

      // Repeat submission with same submissionToken must be idempotent and not grant XP again
      const retryRes = await app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_boss/submit',
        headers: headersFor('student_1', 'USER'),
        payload: {
          submissionToken: 'tok-abc',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      });
      assert.equal(retryRes.statusCode, 200);
      assert.equal(retryRes.json().xpEarned, 0);
      assert.equal(retryRes.json().result.studentScore, penalized ? 0 : 2);
      assert.equal(petUpsert.mock.callCount(), penalized ? 0 : 1);
      await app.close();
    });
  }

  it('GET /submissions and GET /submissions/:id resolve cleanly and enforce user scoping', async () => {
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.examSubmission, 'findMany', async () => [
      { id: 'sub_1', examId: 'exam_1', userId: 'student_1', totalScore: 90, isPassed: true, bossDefeated: false, status: 'AUTO_GRADED' },
    ]);
    stubMethod(prisma.examSubmission, 'count', async () => 1);
    stubMethod(prisma.examSubmission, 'findUnique', async () => ({
      id: 'sub_1',
      examId: 'exam_1',
      userId: 'student_1',
      totalScore: 90,
      isPassed: true,
      bossDefeated: false,
      status: 'AUTO_GRADED',
      feedback: 'عالی',
      exam: { id: 'exam_1', title: 'آزمون ۱', xpReward: 100, questions: [] },
      answers: [],
    }));

    const app = await buildApp();
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams/submissions',
      headers: headersFor('student_1', 'USER'),
    });
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.json().submissions.length, 1);

    const forbiddenRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams/submissions/sub_1',
      headers: headersFor('other_student', 'USER'),
    });
    assert.equal(forbiddenRes.statusCode, 403);

    const ownerRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams/submissions/sub_1',
      headers: headersFor('student_1', 'USER'),
    });
    assert.equal(ownerRes.statusCode, 200);
    assert.equal(ownerRes.json().result.submissionId, 'sub_1');
    await app.close();
  });

  it('GET / ignores invalid difficulty, maps valid difficulty, handles type=BOSS_BATTLE, and handles empty quizzes', async () => {
    const capturedWheres: any[] = [];
    stubMethod(prisma.exam, 'findMany', async (args: any) => {
      capturedWheres.push(args.where);
      return [];
    });
    stubMethod(prisma.exam, 'count', async () => 0);
    stubMethod(prisma.inVideoQuiz, 'findMany', async () => []);

    const app = await buildApp();

    const invalidRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams?difficulty=IMPOSSIBLE',
    });
    assert.equal(invalidRes.statusCode, 200);
    assert.deepEqual(capturedWheres[0], {});
    assert.deepEqual(invalidRes.json().quizzes, []);

    const validRes = await app.inject({
      method: 'GET',
      url: '/api/v1/exams?difficulty=easy&type=boss_battle',
    });
    assert.equal(validRes.statusCode, 200);
    assert.deepEqual(capturedWheres[1], {
      difficulty: 'EASY',
      type: 'BOSS_BATTLE',
    });
    await app.close();
  });

  it('POST /:id/submit objective grading handles option {id,text} mapping, Persian booleans, empty answers, and manual DESCRIPTIVE', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.exam, 'findUnique', async () => ({
      id: 'exam_edge',
      courseId: 'course_1',
      title: 'آزمون ترکیبی',
      description: null,
      type: 'MINI_EXAM',
      difficulty: 'MEDIUM',
      bossType: null,
      durationMin: 20,
      passScore: 50,
      xpReward: 120,
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q_mc',
          examId: 'exam_edge',
          questionText: 'گزینه درست؟',
          type: 'MULTIPLE_CHOICE',
          submissionType: 'IN_APP_INPUT',
          options: [
            { id: 'opt_a', text: 'گزینه الف' },
            { id: 'opt_b', text: '' },
          ],
          correctAnswer: 'opt_a',
          rubric: null,
          score: 2,
          damagePoints: 10,
          order: 1,
        },
        {
          id: 'q_tf',
          examId: 'exam_edge',
          questionText: 'غلط است؟',
          type: 'TRUE_FALSE',
          submissionType: 'IN_APP_INPUT',
          options: ['درست', 'نادرست'],
          correctAnswer: 'false',
          rubric: null,
          score: 2,
          damagePoints: 10,
          order: 2,
        },
        {
          id: 'q_empty',
          examId: 'exam_edge',
          questionText: 'خالی',
          type: 'MULTIPLE_CHOICE',
          submissionType: 'IN_APP_INPUT',
          options: [{ id: 'opt_x', text: '' }],
          correctAnswer: 'opt_x',
          rubric: null,
          score: 2,
          damagePoints: 10,
          order: 3,
        },
        {
          id: 'q_desc',
          examId: 'exam_edge',
          questionText: 'تشریحی',
          type: 'DESCRIPTIVE',
          submissionType: 'IN_APP_INPUT',
          options: [],
          correctAnswer: 'anything',
          rubric: null,
          score: 4,
          damagePoints: 10,
          order: 4,
        },
      ],
    }));

    stubMethod(prisma.examSubmission, 'findFirst', async () => null);
    stubMethod(prisma.examSubmission, 'create', async (args: any) => ({
      id: 'sub_edge',
      ...args.data,
      startedAt: now,
      submittedAt: null,
      answers: [],
    }));
    stubMethod(prisma.questionAnswer, 'upsert', async () => ({}));
    stubMethod(prisma.examSubmission, 'update', async (args: any) => ({
      id: 'sub_edge',
      examId: 'exam_edge',
      userId: 'student_1',
      ...args.data,
    }));
    const petUpsert = stubMethod(prisma.petState, 'upsert', async () => ({}));

    const app = await buildApp();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/exams/exam_edge/submit',
      headers: headersFor('student_1', 'USER'),
      payload: {
        answers: [
          { questionId: 'q_mc', selectedOption: 'گزینه الف' },
          { questionId: 'q_tf', selectedOption: 'نادرست' },
          { questionId: 'q_empty', selectedOption: '   ' },
          { questionId: 'q_desc', answerText: 'anything' },
        ],
      },
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.submission.status, 'PENDING_REVIEW');
    assert.equal(body.isPassed, false);
    assert.equal(body.result.studentScore, 4);
    assert.equal(body.result.questionFeedbacks[0].isCorrect, true);
    assert.equal(body.result.questionFeedbacks[1].isCorrect, true);
    assert.equal(body.result.questionFeedbacks[2].isCorrect, false);
    assert.equal(body.result.questionFeedbacks[3].isCorrect, false);
    assert.equal(petUpsert.mock.callCount(), 0);
    await app.close();
  });

  it('POST /:id/submit concurrent requests with the same submissionToken must not grant XP twice', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    let createSeq = 0;
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.exam, 'findUnique', async () => ({
      id: 'exam_race',
      courseId: 'course_1',
      title: 'آزمون همزمانی',
      description: null,
      type: 'MINI_EXAM',
      difficulty: 'EASY',
      bossType: null,
      durationMin: 15,
      passScore: 50,
      xpReward: 100,
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q_1',
          examId: 'exam_race',
          questionText: '2 + 2 = 4?',
          type: 'TRUE_FALSE',
          submissionType: 'IN_APP_INPUT',
          options: ['درست', 'نادرست'],
          correctAnswer: 'true',
          rubric: null,
          score: 1,
          damagePoints: 10,
          order: 1,
        },
      ],
    }));

    stubMethod(prisma.examSubmission, 'findFirst', async () => null);
    stubMethod(prisma.examSubmission, 'create', async (args: any) => ({
      id: `sub_race_${++createSeq}`,
      examId: args.data.examId,
      userId: args.data.userId,
      assignedBoss: args.data.assignedBoss,
      assignedDiff: args.data.assignedDiff,
      totalScore: 0,
      isPassed: false,
      bossDefeated: false,
      status: 'PENDING_REVIEW',
      feedback: null,
      startedAt: now,
      submittedAt: null,
      answers: [],
    }));
    stubMethod(prisma.questionAnswer, 'upsert', async () => {
      // Simulate async DB latency so two concurrent requests overlap before token cache write
      await new Promise((r) => setTimeout(r, 25));
      return {};
    });
    stubMethod(prisma.examSubmission, 'update', async (args: any) => ({
      id: args.where.id,
      examId: 'exam_race',
      userId: 'student_race',
      ...args.data,
    }));
    const petUpsert = stubMethod(prisma.petState, 'upsert', async () => ({}));

    const app = await buildApp();
    const [resA, resB] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_race/submit',
        headers: headersFor('student_race', 'USER'),
        payload: {
          submissionToken: 'concurrent-tok-1',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      }),
      app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_race/submit',
        headers: headersFor('student_race', 'USER'),
        payload: {
          submissionToken: 'concurrent-tok-1',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      }),
    ]);

    assert.equal(resA.statusCode, 200);
    assert.equal(resB.statusCode, 200);
    assert.equal(petUpsert.mock.callCount(), 1);
    assert.equal(resA.json().xpEarned + resB.json().xpEarned, 100);
    await app.close();
  });

  it('POST /:id/submit concurrent requests targeting same submissionId/examSessionId without submissionToken must not grant XP twice', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.exam, 'findUnique', async () => ({
      id: 'exam_race_no_tok',
      courseId: 'course_1',
      title: 'آزمون همزمانی بدون توکن',
      description: null,
      type: 'MINI_EXAM',
      difficulty: 'EASY',
      bossType: null,
      durationMin: 15,
      passScore: 50,
      xpReward: 100,
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q_1',
          examId: 'exam_race_no_tok',
          questionText: '2 + 2 = 4?',
          type: 'TRUE_FALSE',
          submissionType: 'IN_APP_INPUT',
          options: ['درست', 'نادرست'],
          correctAnswer: 'true',
          rubric: null,
          score: 1,
          damagePoints: 10,
          order: 1,
        },
      ],
    }));

    stubMethod(prisma.examSubmission, 'findUnique', async () => ({
      id: 'sub_same_1',
      examId: 'exam_race_no_tok',
      userId: 'student_race',
      assignedBoss: null,
      assignedDiff: 'EASY',
      totalScore: 0,
      isPassed: false,
      bossDefeated: false,
      status: 'PENDING_REVIEW',
      feedback: null,
      startedAt: now,
      submittedAt: null,
      answers: [],
    }));
    stubMethod(prisma.questionAnswer, 'upsert', async () => {
      await new Promise((r) => setTimeout(r, 25));
      return {};
    });
    stubMethod(prisma.examSubmission, 'update', async (args: any) => ({
      id: args.where.id,
      examId: 'exam_race_no_tok',
      userId: 'student_race',
      ...args.data,
    }));
    const petUpsert = stubMethod(prisma.petState, 'upsert', async () => ({}));

    const app = await buildApp();
    const [resA, resB] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_race_no_tok/submit',
        headers: headersFor('student_race', 'USER'),
        payload: {
          submissionId: 'sub_same_1',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      }),
      app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_race_no_tok/submit',
        headers: headersFor('student_race', 'USER'),
        payload: {
          examSessionId: 'sub_same_1',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      }),
    ]);

    assert.equal(resA.statusCode, 200);
    assert.equal(resB.statusCode, 200);
    assert.equal(petUpsert.mock.callCount(), 1);
    assert.equal(resA.json().xpEarned + resB.json().xpEarned, 100);
    assert.equal(resB.json().gemsEarned, 0);
    assert.equal(resB.json().result.xpEarned, 0);
    await app.close();
  });

  it('POST /:id/submit concurrent requests targeting same submissionId with different submissionTokens must not grant XP twice', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.exam, 'findUnique', async () => ({
      id: 'exam_race_diff_tok',
      courseId: 'course_1',
      title: 'آزمون همزمانی با توکن متفاوت',
      description: null,
      type: 'MINI_EXAM',
      difficulty: 'EASY',
      bossType: null,
      durationMin: 15,
      passScore: 50,
      xpReward: 100,
      createdAt: now,
      updatedAt: now,
      questions: [
        {
          id: 'q_1',
          examId: 'exam_race_diff_tok',
          questionText: '2 + 2 = 4?',
          type: 'TRUE_FALSE',
          submissionType: 'IN_APP_INPUT',
          options: ['درست', 'نادرست'],
          correctAnswer: 'true',
          rubric: null,
          score: 1,
          damagePoints: 10,
          order: 1,
        },
      ],
    }));

    stubMethod(prisma.examSubmission, 'findUnique', async () => ({
      id: 'sub_same_2',
      examId: 'exam_race_diff_tok',
      userId: 'student_race',
      assignedBoss: null,
      assignedDiff: 'EASY',
      totalScore: 0,
      isPassed: false,
      bossDefeated: false,
      status: 'PENDING_REVIEW',
      feedback: null,
      startedAt: now,
      submittedAt: null,
      answers: [],
    }));
    stubMethod(prisma.questionAnswer, 'upsert', async () => {
      await new Promise((r) => setTimeout(r, 25));
      return {};
    });
    stubMethod(prisma.examSubmission, 'update', async (args: any) => ({
      id: args.where.id,
      examId: 'exam_race_diff_tok',
      userId: 'student_race',
      ...args.data,
    }));
    const petUpsert = stubMethod(prisma.petState, 'upsert', async () => ({}));

    const app = await buildApp();
    const [resA, resB] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_race_diff_tok/submit',
        headers: headersFor('student_race', 'USER'),
        payload: {
          submissionId: 'sub_same_2',
          submissionToken: 'diff-tok-a',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      }),
      app.inject({
        method: 'POST',
        url: '/api/v1/exams/exam_race_diff_tok/submit',
        headers: headersFor('student_race', 'USER'),
        payload: {
          submissionId: 'sub_same_2',
          submissionToken: 'diff-tok-b',
          answers: [{ questionId: 'q_1', selectedOption: 'درست' }],
        },
      }),
    ]);

    assert.equal(resA.statusCode, 200);
    assert.equal(resB.statusCode, 200);
    assert.equal(petUpsert.mock.callCount(), 1);
    assert.equal(resA.json().xpEarned + resB.json().xpEarned, 100);
    assert.equal(resB.json().gemsEarned, 0);
    assert.equal(resB.json().result.xpEarned, 0);
    await app.close();
  });
});
