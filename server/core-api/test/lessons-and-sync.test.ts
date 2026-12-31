import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { AchievementConditionType } from '@prisma/client';
import { prisma } from '../src/database/index.js';
import { getLessonStream } from '../src/modules/lessons/lessons.service.js';
import { syncRoutes } from '../src/modules/sync/sync.routes.js';
import { isAchievementConditionMet } from '../src/modules/gamification/achievement.service.js';

describe('Lessons Stream, Offline Sync & Achievements', () => {
  const originalEnv = {
    INTERNAL_SERVICE_KEY: process.env.INTERNAL_SERVICE_KEY,
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  };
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
    if (originalEnv.INTERNAL_SERVICE_KEY === undefined) {
      delete process.env.INTERNAL_SERVICE_KEY;
    } else {
      process.env.INTERNAL_SERVICE_KEY = originalEnv.INTERNAL_SERVICE_KEY;
    }
    if (originalEnv.NEXT_PUBLIC_BASE_URL === undefined) {
      delete process.env.NEXT_PUBLIC_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_BASE_URL = originalEnv.NEXT_PUBLIC_BASE_URL;
    }
  });

  it('getLessonStream enforces paid course access, allows free previews & ADMIN, replaces mux URL, and maps chapters/quizzes', async () => {
    process.env.NEXT_PUBLIC_BASE_URL = 'https://jahatedu.ir';

    const basePaidLesson = {
      id: 'lesson-1',
      title: 'درس مثلثات',
      isFreePreview: false,
      videoUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      attachmentUrl: '/uploads/notes.pdf',
      duration: 12,
      mediaAsset: null,
      videoChapters: [
        { id: 'ch-1', lessonId: 'lesson-1', title: 'مقدمه', startTime: 0, endTime: 120, order: 1, isSkippable: true },
      ],
      inVideoQuizzes: [
        {
          id: 'q-1',
          lessonId: 'lesson-1',
          timestampSec: 60,
          question: 'سینوس ۳۰ درجه؟',
          type: 'MULTIPLE_CHOICE',
          options: [
            { id: 'a', text: '۰.۵', isCorrect: true },
            { id: 'b', text: '۱', isCorrect: false },
          ],
          explanation: 'نصف وتر',
          xpReward: 15,
        },
      ],
      chapter: {
        course: {
          id: 'course-1',
          product: { price: 250000 },
        },
      },
    };

    // 1. Unauthenticated on paid lesson -> AUTHENTICATION_REQUIRED
    stubPrisma(prisma.courseLesson, 'findUnique', (async () => basePaidLesson) as any);
    await assert.rejects(() => getLessonStream('lesson-1'), /AUTHENTICATION_REQUIRED/);

    // 2. Authenticated without purchase -> ENROLLMENT_REQUIRED
    stubPrisma(prisma.order, 'findFirst', (async () => null) as any);
    await assert.rejects(() => getLessonStream('lesson-1', 'user-1', 'USER'), /ENROLLMENT_REQUIRED/);

    // 3. ADMIN bypasses ownership, replaces mux URL, maps chapters & quizzes
    stubPrisma(prisma.lessonProgress, 'findUnique', (async () => ({
      currentTime: 95,
      completed: false,
    })) as any);

    const adminStream = await getLessonStream('lesson-1', 'admin-1', 'ADMIN');
    assert.equal(
      adminStream.streamUrl,
      'https://jahatedu.ir/api/media/hls/cmv5v6imy00001bew42qa9f2z/master.m3u8'
    );
    assert.equal(adminStream.transcriptUrl, 'https://jahatedu.ir/uploads/notes.pdf');
    assert.equal(adminStream.savedPositionSeconds, 95);
    assert.equal(adminStream.durationSeconds, 720);
    assert.equal(adminStream.chapters.length, 1);
    assert.equal(adminStream.chapters[0].allowSkip, true);
    assert.equal(adminStream.quizzes.length, 1);
    assert.equal(adminStream.quizzes[0].correctOptionIndex, 0);
    assert.deepEqual(adminStream.quizzes[0].options, ['۰.۵', '۱']);

    // 4. Free preview open without userId
    stubPrisma(prisma.courseLesson, 'findUnique', (async () => ({
      ...basePaidLesson,
      isFreePreview: true,
      mediaAsset: { hlsMasterUrl: '/api/media/hls/asset-1/master.m3u8', resolutions: ['720p', '480p'] },
    })) as any);

    const previewStream = await getLessonStream('lesson-1');
    assert.equal(previewStream.streamUrl, 'https://jahatedu.ir/api/media/hls/asset-1/master.m3u8');
    assert.deepEqual(previewStream.resolutions, ['720p', '480p']);
  });

  it('syncRoutes handles POST /batch and GET /status via Fastify inject with mocked Prisma', async () => {
    process.env.INTERNAL_SERVICE_KEY = 'sync-internal-key';

    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'user-sync-1',
      mobile: '09124445566',
      role: 'USER',
      name: 'Reza',
    })) as any);
    stubPrisma(prisma.exam, 'findUnique', (async () => ({ id: 'exam-1' })) as any);
    const examCreateMock = stubPrisma(prisma.examSubmission, 'create', (async (args: any) => ({
      id: 'sub-sync-1',
      ...args.data,
    })) as any);
    const lessonUpsertMock = stubPrisma(prisma.lessonProgress, 'upsert', (async (args: any) => args.create) as any);

    const app = Fastify();
    await app.register(fastifyJwt, { secret: 'test-jwt-secret' });
    await app.register(syncRoutes);

    const batchRes = await app.inject({
      method: 'POST',
      url: '/batch',
      headers: {
        'x-internal-service-key': 'sync-internal-key',
        'x-user-id': 'user-sync-1',
      },
      payload: {
        pendingExams: [{ examId: 'exam-1' }],
        watchProgress: [{ lessonId: 'lesson-1', progress: 80, currentTime: 240, completed: false }],
        nodeProgress: [{ nodeId: 'node-1' }],
      },
    });

    assert.equal(batchRes.statusCode, 200);
    const batchBody = batchRes.json();
    assert.equal(batchBody.syncedExams, 1);
    assert.equal(batchBody.syncedWatchProgress, 1);
    assert.equal(batchBody.syncedNodes, 1);
    assert.equal(batchBody.totalSynced, 3);
    assert.equal(examCreateMock.mock.callCount(), 1);
    assert.equal(lessonUpsertMock.mock.callCount(), 1);

    const statusRes = await app.inject({
      method: 'GET',
      url: '/status',
      headers: {
        'x-internal-service-key': 'sync-internal-key',
        'x-user-id': 'user-sync-1',
      },
    });

    assert.equal(statusRes.statusCode, 200);
    const statusBody = statusRes.json();
    assert.equal(statusBody.isReady, true);
    assert.equal(statusBody.status, 'SYNCED');
    assert.equal(statusBody.recommendedSyncIntervalSeconds, 300);

    await app.close();
  });

  it('isAchievementConditionMet evaluates all condition types and keeps MANUAL false', () => {
    const metrics = {
      lessonsCompleted: 10,
      examsCompleted: 4,
      bossesDefeated: 2,
      streakDays: 7,
      studyMinutes: 120,
      perfectScores: 1,
      leaderboardRank: 3,
    };

    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.LESSONS_COMPLETED, conditionValue: 10 }, metrics),
      true
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.EXAMS_COMPLETED, conditionValue: 5 }, metrics),
      false
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.BOSSES_DEFEATED, conditionValue: 2 }, metrics),
      true
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.STREAK_DAYS, conditionValue: 7 }, metrics),
      true
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.STUDY_MINUTES, conditionValue: 121 }, metrics),
      false
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.PERFECT_SCORE, conditionValue: 1 }, metrics),
      true
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.LEADERBOARD_RANK, conditionValue: 5 }, metrics),
      true
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.LEADERBOARD_RANK, conditionValue: 2 }, metrics),
      false
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.LEADERBOARD_RANK, conditionValue: 10 }, { ...metrics, leaderboardRank: null }),
      false
    );
    assert.equal(
      isAchievementConditionMet({ conditionType: AchievementConditionType.MANUAL, conditionValue: 0 }, metrics),
      false
    );
  });
});
