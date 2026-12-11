import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { NodeProgressStatus, NodeUnlockType } from '@prisma/client';
import { prisma } from '../../src/database/index.js';
import { courseRoutes } from '../../src/modules/courses/courses.routes.js';

/**
 * Route-level proof of the admin unlock (spec A5): only a MANUAL_BY_ADMIN
 * node can be unlocked, only inside its own course, only by an admin, and
 * an unlock never undoes a completion.
 *
 * Auth comes from the internal-service path: `x-internal-service-key` plus
 * `x-user-role`. A missing key means the request is anonymous.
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

const INTERNAL_KEY = 'roadmap-admin-unlock-test-key';
const COURSE_ID = 'course-unlock-1';
const OTHER_COURSE_ID = 'course-unlock-other';
const ROADMAP_ID = 'rm-unlock-1';
const NODE_ID = 'n-manual';
const LEARNER = 'learner-1';

function nodeRow(overrides: Record<string, unknown> = {}) {
  return {
    id: NODE_ID,
    roadmapId: ROADMAP_ID,
    title: 'Manual',
    type: 'VIDEO_LESSON',
    order: 2,
    unlockType: NodeUnlockType.MANUAL_BY_ADMIN,
    unlockScore: null,
    requiredNodeId: 'n-1',
    roadmap: { id: ROADMAP_ID },
    ...overrides,
  };
}

/**
 * The route writes through the transaction client; the follow-up sync
 * writes through `prisma` directly. Two separate clients keep the two
 * apart, so a write count is never confused between them.
 */
function stubUnlockPersistence(existingStatus: string | null) {
  const userRoadmap = { id: 'ur-1', userId: LEARNER, roadmapId: ROADMAP_ID };
  const inTransaction: any[] = [];
  const tx = {
    userRoadmap: {
      upsert: async () => ({
        ...userRoadmap,
        status: NodeProgressStatus.IN_PROGRESS,
        currentOrder: 1,
        nodeProgress: [],
      }),
    },
    userNodeProgress: {
      findUnique: async () => (existingStatus ? { status: existingStatus } : null),
      upsert: async (args: any) => {
        inTransaction.push(args);
        return { id: 'unp-1', ...args.create, ...args.update };
      },
    },
  };
  stubMethod(prisma, '$transaction', async (arg: any) =>
    typeof arg === 'function' ? arg(tx) : Promise.all(arg)
  );
  // The sync also writes through prisma (it persists the rows it recomputes).
  stubMethod(prisma.userNodeProgress, "upsert", async (args: any) => ({
    id: 'unp-sync',
    ...args.create,
    ...args.update,
  }));
  return inTransaction;
}

/**
 * The follow-up sync reads the roadmap and the learner's rows. It is
 * stubbed before the persistence stubs below so it cannot overwrite the
 * transaction, which the route and the sync share.
 */
function stubSync() {
  stubMethod(prisma.roadmap, 'findUnique', async () => ({
    id: ROADMAP_ID,
    courseId: COURSE_ID,
    isPublished: true,
    nodes: [
      { id: 'n-1', order: 1, unlockType: NodeUnlockType.PREVIOUS_COMPLETED, requiredNodeId: null },
      nodeRow(),
    ],
  }));
  stubMethod(prisma.lessonProgress, 'findMany', async () => []);
  stubMethod(prisma.examSubmission, 'findMany', async () => []);
  stubMethod(prisma.userRoadmap, 'update', async (args: any) => ({ id: 'ur-1', ...args.data }));
  // The sync upserts the learner roadmap through prisma, not through `tx`.
  stubMethod(prisma.userRoadmap, "upsert", async () => ({
    ...{ id: "ur-1", userId: LEARNER, roadmapId: ROADMAP_ID },
    status: NodeProgressStatus.IN_PROGRESS,
    currentOrder: 1,
    nodeProgress: [],
  }));
}

async function buildApp() {
  process.env.INTERNAL_SERVICE_KEY = INTERNAL_KEY;
  const app = Fastify();
  await app.register(courseRoutes, { prefix: '/api/v1/courses' });
  return app;
}

const headersFor = (role?: string) =>
  role ? { 'x-internal-service-key': INTERNAL_KEY, 'x-user-role': role } : {};

function unlock(app: Awaited<ReturnType<typeof buildApp>>, role: string | undefined, body: unknown = { userId: LEARNER }) {
  return app.inject({
    method: 'POST',
    url: `/api/v1/courses/${COURSE_ID}/roadmap/nodes/${NODE_ID}/unlock`,
    headers: headersFor(role),
    payload: body as any,
  });
}

describe('POST /:courseId/roadmap/nodes/:nodeId/unlock', () => {
  afterEach(restoreStubs);

  it('rejects an anonymous caller with 401 and writes nothing', async () => {
    const lookup = stubMethod(prisma.roadmapNode, 'findFirst', async () => nodeRow());
    const app = await buildApp();

    const res = await unlock(app, undefined);
    assert.equal(res.statusCode, 401);
    assert.equal(lookup.mock.callCount(), 0, 'auth must run before any lookup');
    await app.close();
  });

  it('rejects a USER with 403 and writes nothing', async () => {
    const lookup = stubMethod(prisma.roadmapNode, 'findFirst', async () => nodeRow());
    const app = await buildApp();

    const res = await unlock(app, 'USER');
    assert.equal(res.statusCode, 403);
    assert.equal(lookup.mock.callCount(), 0);
    await app.close();
  });

  it('returns 404 NODE_NOT_FOUND for a node outside this course', async () => {
    const lookup = stubMethod(prisma.roadmapNode, 'findFirst', async (args: any) => {
      assert.equal(args.where.roadmap.courseId, COURSE_ID, 'the lookup is scoped to the course');
      return null;
    });
    const txWrites = stubUnlockPersistence(null);
    const app = await buildApp();

    const res = await unlock(app, 'ADMIN');
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error, 'NODE_NOT_FOUND');
    assert.equal(lookup.mock.callCount(), 1);
    assert.equal(txWrites.length, 0, 'nothing may be written');
    await app.close();
  });

  it('returns 400 NODE_NOT_MANUALLY_UNLOCKABLE for a rule-unlocked node', async () => {
    stubMethod(prisma.roadmapNode, 'findFirst', async () =>
      nodeRow({ unlockType: NodeUnlockType.MIN_SCORE })
    );
    const txWrites = stubUnlockPersistence(null);
    const app = await buildApp();

    const res = await unlock(app, 'ADMIN');
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error, 'NODE_NOT_MANUALLY_UNLOCKABLE');
    assert.equal(txWrites.length, 0, 'nothing may be written');
    await app.close();
  });

  it('flips a LOCKED MANUAL_BY_ADMIN node to AVAILABLE for the learner', async () => {
    stubMethod(prisma.roadmapNode, 'findFirst', async () => nodeRow());
    stubSync();
    const txWrites = stubUnlockPersistence(NodeProgressStatus.LOCKED);
    const app = await buildApp();

    const res = await unlock(app, 'ADMIN');
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.success, true);
    assert.ok(body.progress, 'the response carries the synced progress');
    assert.equal(body.progress.roadmapId, ROADMAP_ID);

    assert.equal(txWrites.length, 1, 'the route writes the node exactly once');
    const routeWrite = txWrites[0];
    assert.equal(routeWrite.where.userRoadmapId_nodeId.nodeId, NODE_ID);
    assert.equal(routeWrite.create.userId, LEARNER);
    assert.equal(routeWrite.create.status, NodeProgressStatus.AVAILABLE);
    assert.equal(routeWrite.update.status, NodeProgressStatus.AVAILABLE);
    await app.close();
  });

  it('keeps a COMPLETED node completed: an unlock never undoes it', async () => {
    stubMethod(prisma.roadmapNode, 'findFirst', async () => nodeRow());
    stubSync();
    const txWrites = stubUnlockPersistence(NodeProgressStatus.COMPLETED);
    const app = await buildApp();

    const res = await unlock(app, 'ADMIN');
    assert.equal(res.statusCode, 200);
    assert.equal(txWrites.length, 0, 'a completed node must not be rewritten');
    await app.close();
  });

  it('rejects a body without userId with 400 before any lookup', async () => {
    const lookup = stubMethod(prisma.roadmapNode, 'findFirst', async () => nodeRow());
    const app = await buildApp();

    const res = await unlock(app, 'ADMIN', {});
    assert.equal(res.statusCode, 400);
    assert.equal(lookup.mock.callCount(), 0);
    await app.close();
  });
});
