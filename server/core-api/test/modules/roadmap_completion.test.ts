import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../../src/database/index.js';
import {
  NodeLockedError,
  NodeNotPassedError,
  completeRoadmapNodeForUser,
  syncLessonToRoadmaps,
} from '../../src/modules/roadmaps/roadmap_builder.service.js';

/**
 * Server-verified completion (spec A4): a locked node is rejected with 409
 * and grants nothing, an exam node without a passing submission is rejected,
 * rewards are granted exactly once, and a repeat completion grants nothing.
 */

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

/** syncUserRoadmapProgress writes changed rows through a batched $transaction. */
function stubBatchTransaction() {
  stubMethod(prisma, '$transaction', async (arg: any) =>
    Array.isArray(arg) ? Promise.all(arg) : arg(prisma)
  );
}

const USER = 'user-1';
const ROADMAP = 'rm-1';

function node(overrides: Record<string, unknown> = {}) {
  return {
    id: 'n-1',
    roadmapId: ROADMAP,
    title: 'A',
    type: 'VIDEO_LESSON',
    order: 1,
    xpReward: 50,
    gemsReward: 5,
    isRequired: true,
    unlockType: 'PREVIOUS_COMPLETED',
    unlockScore: null as number | null,
    requiredNodeId: null as string | null,
    lessonId: null as string | null,
    examId: null as string | null,
    chapterId: null,
    ...overrides,
  };
}

function stubUserRoadmap() {
  return stubMethod(prisma.userRoadmap, 'upsert', async (args: any) => ({
    id: 'ur-1',
    userId: args.create.userId,
    roadmapId: args.create.roadmapId,
    status: 'IN_PROGRESS',
    currentOrder: 1,
    nodeProgress: [],
  }));
}

describe('completeRoadmapNodeForUser (server-verified completion)', () => {
  afterEach(restoreStubs);

  it('rejects completing a LOCKED node with 409 NODE_LOCKED and grants nothing', async () => {
    stubMethod(prisma.roadmapNode, 'findUnique', async () => node());
    stubUserRoadmap();
    stubMethod(prisma.userNodeProgress, 'findUnique', async () => ({
      id: 'p-1',
      status: 'LOCKED',
      score: null,
      stars: 0,
      attempts: 0,
    }));
    const upsertProgress = stubMethod(prisma.userNodeProgress, 'upsert', async () => ({}));

    await assert.rejects(
      () => completeRoadmapNodeForUser(USER, 'n-1', { score: 100, stars: 3 }),
      (error: unknown) => {
        assert.ok(error instanceof NodeLockedError);
        assert.equal(error.code, 'NODE_LOCKED');
        return true;
      }
    );
    assert.equal(upsertProgress.mock.callCount(), 0, 'no progress may be written');
  });

  it('rejects an exam node without a passing submission with 409 NODE_NOT_PASSED', async () => {
    stubMethod(prisma.roadmapNode, 'findUnique', async () =>
      node({ type: 'BOSS_BATTLE', examId: 'exam-1', unlockScore: 80 })
    );
    stubUserRoadmap();
    stubMethod(prisma.userNodeProgress, 'findUnique', async () => ({
      id: 'p-1',
      status: 'AVAILABLE',
      score: null,
      stars: 0,
      attempts: 0,
    }));
    stubMethod(prisma.examSubmission, 'findFirst', async () => null);
    const upsertProgress = stubMethod(prisma.userNodeProgress, 'upsert', async () => ({}));

    await assert.rejects(
      () => completeRoadmapNodeForUser(USER, 'n-1', { score: 100, stars: 3 }),
      (error: unknown) => {
        assert.ok(error instanceof NodeNotPassedError);
        assert.equal(error.code, 'NODE_NOT_PASSED');
        return true;
      }
    );
    assert.equal(upsertProgress.mock.callCount(), 0, 'no progress may be written');
  });

  it('derives score/stars from evidence, grants the node rewards once, and returns them', async () => {
    const grants: Array<{ xpReward: number; gemsReward: number }> = [];
    stubBatchTransaction();
    stubMethod(prisma.roadmapNode, 'findUnique', async () => node({ lessonId: 'lesson-1', xpReward: 70, gemsReward: 7 }));
    stubUserRoadmap();
    stubMethod(prisma.userNodeProgress, 'findUnique', async () => ({
      id: 'p-1',
      status: 'AVAILABLE',
      score: null,
      stars: 0,
      attempts: 0,
    }));
    stubMethod(prisma.examSubmission, 'findFirst', async () => null);
    stubMethod(prisma.lessonProgress, 'findUnique', async () => ({
      progress: 80,
      completed: false,
      lastWatchedAt: new Date('2026-01-01T00:00:00Z'),
    }));
    stubMethod(prisma.userNodeProgress, 'upsert', async (args: any) => ({ id: 'p-1', ...args.update }));
    stubMethod(prisma.roadmap, 'findUnique', async () => ({
      id: ROADMAP,
      nodes: [node({ lessonId: 'lesson-1' })],
    }));
    stubMethod(prisma.userRoadmap, 'update', async (args: any) => ({ id: 'ur-1', ...args.data }));
    stubMethod(prisma.lessonProgress, 'findMany', async () => []);
    stubMethod(prisma.examSubmission, 'findMany', async () => []);

    const result = await completeRoadmapNodeForUser(USER, 'n-1', { score: 100, stars: 3 },
      async (input: { xpReward: number; gemsReward: number }) => {
        grants.push({ xpReward: input.xpReward, gemsReward: input.gemsReward });
      });

    assert.deepEqual(result.rewards, { xp: 70, gems: 7 }, 'rewards come from the node');
    assert.equal(grants.length, 1, 'grantRewards must be called exactly once');
    assert.deepEqual(grants[0], { xpReward: 70, gemsReward: 7 });

    const written = (prisma.userNodeProgress.upsert as any).mock.calls[0].arguments[0];
    assert.equal(written.update.score, 80, 'score is derived from evidence, not the client');
    assert.equal(written.update.stars, 2);
  });

  it('grants nothing on a second completion of the same node', async () => {
    const grants: Array<{ xpReward: number; gemsReward: number }> = [];
    stubBatchTransaction();
    stubMethod(prisma.roadmapNode, 'findUnique', async () => node({ lessonId: 'lesson-1' }));
    stubUserRoadmap();
    stubMethod(prisma.userNodeProgress, 'findUnique', async () => ({
      id: 'p-1',
      status: 'COMPLETED',
      score: 95,
      stars: 3,
      attempts: 1,
      completedAt: new Date('2026-01-01T00:00:00Z'),
    }));
    stubMethod(prisma.lessonProgress, 'findUnique', async () => null);
    stubMethod(prisma.userNodeProgress, 'upsert', async (args: any) => ({ id: 'p-1', ...args.update }));
    stubMethod(prisma.roadmap, 'findUnique', async () => ({
      id: ROADMAP,
      nodes: [node({ lessonId: 'lesson-1' })],
    }));
    stubMethod(prisma.lessonProgress, 'findMany', async () => []);
    stubMethod(prisma.examSubmission, 'findMany', async () => []);

    const result = await completeRoadmapNodeForUser(USER, 'n-1', { score: 100, stars: 3 },
      async (input: { xpReward: number; gemsReward: number }) => {
        grants.push({ xpReward: input.xpReward, gemsReward: input.gemsReward });
      });

    assert.deepEqual(result.rewards, { xp: 0, gems: 0 });
    assert.equal(grants.length, 0, 'a repeat completion must not grant again');
  });
});

describe('syncLessonToRoadmaps (lesson progress side effect)', () => {
  afterEach(restoreStubs);

  /**
   * `lessonIdOrNodeId` resolves to one direct node by id; the linked-node
   * lookup returns nothing, so each case exercises exactly one node. The
   * follow-up progress sync is fully stubbed because it always persists.
   */
  function stubSingleDirectNode(direct: ReturnType<typeof node>, progress: Record<string, unknown> | null) {
    stubMethod(prisma.roadmapNode, 'findUnique', async (args: any) =>
      args.where.id === direct.id ? direct : null
    );
    stubMethod(prisma.roadmapNode, 'findMany', async () => []);
    stubUserRoadmap();
    stubMethod(prisma.userNodeProgress, 'findUnique', async () => progress);
    stubMethod(prisma.userNodeProgress, 'upsert', async (args: any) => ({ id: 'p-1', ...args.update }));
    stubMethod(prisma.roadmap, 'findUnique', async () => ({ id: ROADMAP, nodes: [direct] }));
    stubMethod(prisma.userRoadmap, 'update', async (args: any) => ({ id: 'ur-1', ...args.data }));
    stubMethod(prisma.lessonProgress, 'findMany', async () => []);
    stubMethod(prisma.examSubmission, 'findMany', async () => []);
    stubMethod(prisma.examSubmission, 'findFirst', async () => null);
    stubMethod(prisma.lessonProgress, 'findUnique', async () => null);
    stubBatchTransaction();
  }

  it('skips a locked node instead of failing the lesson ping, then syncs the roadmap', async () => {
    const direct = node({ id: 'n-locked', lessonId: 'lesson-1' });
    stubSingleDirectNode(direct, { id: 'p-1', status: 'LOCKED', score: null, stars: 0, attempts: 0 });

    await assert.doesNotReject(() => syncLessonToRoadmaps(USER, direct.id, 100, true));
  });

  it('skips an exam node without a passing submission', async () => {
    const direct = node({ id: 'n-exam', type: 'BOSS_BATTLE', examId: 'exam-1' });
    stubSingleDirectNode(direct, { id: 'p-1', status: 'AVAILABLE', score: null, stars: 0, attempts: 0 });
    stubMethod(prisma.examSubmission, 'findFirst', async () => ({ isPassed: false, totalScore: 20 }));

    await assert.doesNotReject(() => syncLessonToRoadmaps(USER, direct.id, 100, true));
  });

  it('grants the node rewards when a lesson completes an available node', async () => {
    const direct = node({ id: 'n-open', lessonId: 'lesson-1', xpReward: 40, gemsReward: 4 });
    const grants: Array<{ xpReward: number; gemsReward: number }> = [];
    stubSingleDirectNode(direct, { id: 'p-1', status: 'AVAILABLE', score: null, stars: 0, attempts: 0 });
    stubBatchTransaction();
    stubMethod(prisma.lessonProgress, 'findUnique', async () => ({
      progress: 100,
      completed: true,
      lastWatchedAt: new Date('2026-01-01T00:00:00Z'),
    }));

    await syncLessonToRoadmaps(USER, direct.id, 100, true, async (input) => {
      grants.push({ xpReward: input.xpReward, gemsReward: input.gemsReward });
    });
    assert.deepEqual(grants, [{ xpReward: 40, gemsReward: 4 }]);
  });

  it('never completes a node when the lesson is not completed', async () => {
    const direct = node({ id: 'n-open', lessonId: 'lesson-1' });
    stubMethod(prisma.roadmapNode, 'findUnique', async () => direct);
    stubMethod(prisma.roadmapNode, 'findMany', async () => []);
    stubMethod(prisma.roadmap, 'findUnique', async () => ({ id: ROADMAP, nodes: [direct] }));
    stubUserRoadmap();
    stubBatchTransaction();
    stubMethod(prisma.lessonProgress, 'findMany', async () => []);
    const progressWrite = stubMethod(prisma.userNodeProgress, 'upsert', async () => ({}));

    await syncLessonToRoadmaps(USER, direct.id, 40, false);
    assert.ok(progressWrite.mock.callCount() > 0, 'the sync still records the node state');
    for (const call of progressWrite.mock.calls) {
      const written = (call.arguments[0] as any).update.status ?? (call.arguments[0] as any).create.status;
      assert.notEqual(written, 'COMPLETED', 'a partial lesson must not complete the node');
    }
  });
});
