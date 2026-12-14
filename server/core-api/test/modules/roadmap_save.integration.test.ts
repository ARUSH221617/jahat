import { describe, it, before, after } from 'node:test';
import { createConnection } from 'node:net';
import assert from 'node:assert/strict';
import Prisma from '@prisma/client';
import { saveCourseRoadmap } from '../../src/modules/roadmaps/roadmap_builder.service.js';

/**
 * Real-database proof of the regression rule: saving an unchanged roadmap
 * through a real `prisma.$transaction` keeps node ids and every
 * UserNodeProgress row, and a removed node's progress cascades while a
 * survivor's does not.
 *
 * The 16 unit cases in roadmap_save.test.ts run against a hand-written fake
 * of the transaction client; this file is what proves the same algorithm
 * through Prisma itself (FK ordering, onDelete: Cascade, Prisma.DbNull).
 *
 * Skips (does not fail) when no local database is reachable. It never points
 * at anything but a local database: a remote DATABASE_URL is refused.
 *
 * Reachability is probed once, before the suite is registered: a URL that
 * looks local is not enough, the connection must actually answer. A skipped
 * run is reported as skipped, so a green run without Postgres is never
 * mistaken for the real-database proof.
 */

const DATABASE_URL = process.env.DATABASE_URL ?? '';

function databaseIsLocal(url: string): boolean {
  try {
    const { hostname } = new URL(url);
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1' || hostname === '[::1]';
  } catch {
    return false;
  }
}

/** Resolves true only when a TCP connection to the database host is accepted. */
async function databaseIsReachable(url: string): Promise<boolean> {
  if (!databaseIsLocal(url)) return false;
  const { hostname, port } = new URL(url);
  return new Promise<boolean>((resolve) => {
    const socket = createConnection({ host: hostname.replace(/^\[(.*)\]$/, '$1'), port: Number(port) || 5432 });
    const finish = (reachable: boolean) => {
      socket.destroy();
      resolve(reachable);
    };
    socket.setTimeout(1500, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

const reachable = await databaseIsReachable(DATABASE_URL);
const describeOrSkip = reachable ? describe : describe.skip;

const prisma = DATABASE_URL ? new Prisma.PrismaClient({ datasourceUrl: DATABASE_URL }) : null;

const MOBILE_PREFIX = '0999000';
const marker = `it-rm-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
const courseSlug = `${marker}-course`;
const userMobile = `${MOBILE_PREFIX}${String(Date.now()).slice(-4)}`;

/** Unique id so a crashed earlier run cannot collide with this one. */
const courseId = `${marker}`;

async function cleanup(): Promise<void> {
  if (!prisma) return;
  // Course cascades to Roadmap -> RoadmapNode; UserRoadmap/UserNodeProgress
  // cascade from Roadmap and User. Deleting the course and the user is enough.
  await prisma.course.deleteMany({ where: { id: courseId } });
  await prisma.user.deleteMany({ where: { mobile: userMobile } });
}

describeOrSkip('saveCourseRoadmap against real Postgres', () => {
  let userId: string;
  let productId: string;
  let instructorId: string;

  before(async () => {
    await cleanup();
    const instructor = await prisma!.user.create({ data: { mobile: `${userMobile}1`, name: 'it instructor' } });
    instructorId = instructor.id;
    const product = await prisma!.product.create({
      data: { title: `it product ${marker}`, description: '-', thumbnail: '-', type: 'COURSE' },
    });
    productId = product.id;
    await prisma!.course.create({
      data: { id: courseId, duration: '1h', instructorId, productId },
    });
    const learner = await prisma!.user.create({ data: { mobile: userMobile, name: 'it learner' } });
    userId = learner.id;
  });

  after(async () => {
    await cleanup();
    await prisma!.$disconnect();
  });

  it('keeps node ids and every progress row when the same payload is saved twice', async () => {
    const payload = {
      courseId,
      title: 'نقشه راه یکپارچه',
      nodes: [
        { id: 'temp-a', title: 'A', order: 1 },
        { id: 'temp-b', title: 'B', order: 2, requiredNodeId: 'temp-a' },
        { id: 'temp-c', title: 'C', order: 3, requiredNodeId: 'temp-b' },
      ],
    };

    const first = await prisma!.$transaction((tx) => saveCourseRoadmap(tx, payload));
    const [a, b, c] = first.nodes;
    assert.ok(a && b && c, 'three nodes must come back');
    assert.equal(b.requiredNodeId, a.id, 'temp-a must resolve to the server id of A');
    assert.equal(c.requiredNodeId, b.id);

    // Learner progress: A completed, B available, C locked.
    const userRoadmap = await prisma!.userRoadmap.create({
      data: { userId, roadmapId: first.id, status: 'IN_PROGRESS', currentOrder: 1 },
    });
    await prisma!.userNodeProgress.createMany({
      data: [
        { userRoadmapId: userRoadmap.id, nodeId: a.id, userId, status: 'COMPLETED', score: 92, stars: 3, attempts: 1 },
        { userRoadmapId: userRoadmap.id, nodeId: b.id, userId, status: 'AVAILABLE' },
        { userRoadmapId: userRoadmap.id, nodeId: c.id, userId, status: 'LOCKED' },
      ],
    });
    const progressBefore = await prisma!.userNodeProgress.count({ where: { userRoadmapId: userRoadmap.id } });
    assert.equal(progressBefore, 3);

    // Same payload, but now with the real ids the first save returned: what
    // the builder sends on an unchanged re-save.
    const unchanged = {
      courseId,
      title: 'نقشه راه یکپارچه',
      nodes: [
        { id: a.id, title: 'A', order: 1 },
        { id: b.id, title: 'B', order: 2, requiredNodeId: a.id },
        { id: c.id, title: 'C', order: 3, requiredNodeId: b.id },
      ],
    };
    const second = await prisma!.$transaction((tx) => saveCourseRoadmap(tx, unchanged));

    assert.deepEqual(
      second.nodes.map((n) => n.id).sort(),
      [a.id, b.id, c.id].sort(),
      'node ids must not change'
    );
    const progressAfter = await prisma!.userNodeProgress.findMany({
      where: { userRoadmapId: userRoadmap.id },
      orderBy: { nodeId: 'asc' },
    });
    assert.equal(progressAfter.length, 3, 'no progress row may be lost');
    const expectedStatus: Record<string, string> = {
      [a.id]: 'COMPLETED',
      [b.id]: 'AVAILABLE',
      [c.id]: 'LOCKED',
    };
    for (const row of progressAfter) {
      assert.equal(row.status, expectedStatus[row.nodeId], `status of ${row.nodeId} must survive`);
    }
    const completed = progressAfter.find((row) => row.nodeId === a.id)!;
    assert.equal(completed.score, 92);
    assert.equal(completed.stars, 3);
    assert.equal(completed.attempts, 1);

    // Remove B from the payload: its progress cascades, A's and C's survive.
    const withoutB = {
      courseId,
      title: 'نقشه راه یکپارچه',
      nodes: [
        { id: a.id, title: 'A', order: 1 },
        { id: c.id, title: 'C', order: 2, requiredNodeId: a.id },
      ],
    };
    const third = await prisma!.$transaction((tx) => saveCourseRoadmap(tx, withoutB));

    assert.deepEqual(third.nodes.map((n) => n.id).sort(), [a.id, c.id].sort());
    const surviving = await prisma!.userNodeProgress.findMany({
      where: { userRoadmapId: userRoadmap.id },
      orderBy: { nodeId: 'asc' },
    });
    assert.deepEqual(
      surviving.map((row) => row.nodeId).sort(),
      [a.id, c.id].sort(),
      "B's progress must cascade away; A's and C's must survive"
    );
  });
});

// Reported as a skipped test (not just a missing suite) so the run summary
// shows that the real-database proof did not execute.
if (!reachable) {
  describe('saveCourseRoadmap against real Postgres', () => {
    it.skip('SKIPPED: no local Postgres answers at DATABASE_URL (start it with `pnpm infra:up`)', () => {});
  });
}
