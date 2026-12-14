import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { prisma } from '../../src/database/index.js';
import { courseRoutes } from '../../src/modules/courses/courses.routes.js';

/**
 * Route-level proof of publish gating (spec A2): an unpublished roadmap is
 * invisible to learners and visible to admins, and publishing an empty
 * roadmap is rejected.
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

const INTERNAL_KEY = 'roadmap-publish-test-key';
const COURSE_ID = 'course-pub-1';
const ROADMAP_ID = 'rm-pub-1';

const course = { id: COURSE_ID };
const nodeRows = [
  { id: 'n-1', roadmapId: ROADMAP_ID, title: 'A', order: 1, requiredNodeId: null },
  { id: 'n-2', roadmapId: ROADMAP_ID, title: 'B', order: 2, requiredNodeId: 'n-1' },
];

function roadmapRow(isPublished: boolean) {
  return {
    id: ROADMAP_ID,
    courseId: COURSE_ID,
    title: 'نقشه راه',
    description: null,
    gradeId: null,
    isPublished,
    canvasConfig: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    nodes: nodeRows,
  };
}

const headersFor = (role?: string) =>
  role
    ? { 'x-internal-service-key': INTERNAL_KEY, 'x-user-role': role }
    : {};

async function buildApp() {
  process.env.INTERNAL_SERVICE_KEY = INTERNAL_KEY;
  const app = Fastify();
  await app.register(courseRoutes, { prefix: '/api/v1/courses' });
  return app;
}

/** Stubs shared by every case: the course exists, no sync runs for guests. */
function stubCourseLookup() {
  stubMethod(prisma.course, 'findUnique', async (args: any) =>
    args?.where?.id === COURSE_ID || args?.where?.slug === COURSE_ID ? course : null
  );
  stubMethod(prisma.course, 'findFirst', async (args: any) =>
    args?.where?.OR?.some((c: any) => c.id === COURSE_ID || c.slug === COURSE_ID) ? course : null
  );
}

describe('learner GET /:courseId/roadmap publish gating', () => {
  afterEach(restoreStubs);

  it('returns 404 ROADMAP_NOT_FOUND for an anonymous caller when unpublished', async () => {
    stubCourseLookup();
    stubMethod(prisma.roadmap, 'findFirst', async () => roadmapRow(false));
    const app = await buildApp();

    const res = await app.inject({ method: 'GET', url: `/api/v1/courses/${COURSE_ID}/roadmap` });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error, 'ROADMAP_NOT_FOUND');
    await app.close();
  });

  it('returns 404 ROADMAP_NOT_FOUND for a USER when unpublished', async () => {
    stubCourseLookup();
    stubMethod(prisma.roadmap, 'findFirst', async () => roadmapRow(false));
    const app = await buildApp();

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/courses/${COURSE_ID}/roadmap`,
      headers: headersFor('USER'),
    });
    assert.equal(res.statusCode, 404);
    assert.equal(res.json().error, 'ROADMAP_NOT_FOUND');
    await app.close();
  });

  it('returns 200 for an ADMIN when unpublished (preview)', async () => {
    stubCourseLookup();
    stubMethod(prisma.roadmap, 'findFirst', async () => roadmapRow(false));
    const app = await buildApp();

    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/courses/${COURSE_ID}/roadmap`,
      headers: headersFor('ADMIN'),
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.roadmap?.isPublished, false);
    await app.close();
  });

  it('returns 200 for everyone when published', async () => {
    stubCourseLookup();
    stubMethod(prisma.roadmap, 'findFirst', async () => roadmapRow(true));
    const app = await buildApp();

    for (const role of [undefined, 'USER', 'ADMIN']) {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/courses/${COURSE_ID}/roadmap`,
        headers: headersFor(role),
      });
      assert.equal(res.statusCode, 200, `role=${role}`);
    }
    await app.close();
  });
});

describe('POST /:courseId/roadmap/publish', () => {
  afterEach(restoreStubs);

  it('returns 400 EMPTY_ROADMAP when publishing a roadmap with zero nodes', async () => {
    stubMethod(prisma.roadmap, 'findFirst', async () => ({ ...roadmapRow(false), nodes: [] }));
    stubMethod(prisma.roadmapNode, 'count', async () => 0);
    const update = stubMethod(prisma.roadmap, 'update', async (args: any) => ({
      ...roadmapRow(false),
      isPublished: args.data.isPublished,
    }));
    const app = await buildApp();

    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/courses/${COURSE_ID}/roadmap/publish`,
      headers: headersFor('ADMIN'),
      payload: { isPublished: true },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error, 'EMPTY_ROADMAP');
    assert.equal(update.mock.callCount(), 0, 'nothing may be written');
    await app.close();
  });

  it('publishes when there is at least one node', async () => {
    stubMethod(prisma.roadmap, 'findFirst', async () => roadmapRow(false));
    stubMethod(prisma.roadmapNode, 'count', async () => 2);
    stubMethod(prisma.roadmap, 'update', async (args: any) => ({
      ...roadmapRow(args.data.isPublished),
    }));
    const app = await buildApp();

    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/courses/${COURSE_ID}/roadmap/publish`,
      headers: headersFor('ADMIN'),
      payload: { isPublished: true },
    });
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().isPublished, true);
    await app.close();
  });
});
