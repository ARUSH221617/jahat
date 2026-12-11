import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import {
  RoadmapCycleError,
  RoadmapSaveValidationError,
  saveCourseRoadmap,
} from '../../src/modules/roadmaps/roadmap_builder.service.js';

/**
 * Minimal in-memory stand-in for the Prisma transaction client. Only the
 * methods saveCourseRoadmap calls exist. Like the real client, `undefined`
 * fields in `data` are dropped (left unchanged) while `null` is written, and
 * deleting a node cascade-removes its fake `userProgress` rows
 * (models RoadmapNode.userProgress onDelete: Cascade).
 */
interface FakeNode {
  id: string;
  roadmapId: string;
  title: string;
  description: string | null;
  type: string;
  order: number;
  positionX: number;
  positionY: number;
  xpReward: number;
  gemsReward: number;
  isRequired: boolean;
  unlockType: string;
  unlockScore: number | null;
  requiredNodeId: string | null;
  chapterId: string | null;
  lessonId: string | null;
  examId: string | null;
  config: unknown;
}

interface FakeProgress {
  id: string;
  userRoadmapId: string;
  nodeId: string;
  status: string;
}

interface FakeTx {
  roadmap: {
    findUnique: (args: any) => Promise<any>;
    create: (args: any) => Promise<any>;
    update: (args: any) => Promise<any>;
  };
  roadmapNode: {
    findMany: (args: any) => Promise<FakeNode[]>;
    create: (args: any) => Promise<FakeNode>;
    update: (args: any) => Promise<FakeNode>;
    deleteMany: (args: any) => Promise<{ count: number }>;
  };
}

interface FakeStore {
  tx: FakeTx;
  roadmaps: any[];
  nodes: FakeNode[];
  progress: FakeProgress[];
  /** Every mutating call, in order, as `${model}.${method}`. */
  writes: string[];
  /** Arguments of every roadmapNode.deleteMany call. */
  deleteManyArgs: any[];
  /** Arguments of every roadmapNode.create call. */
  createArgs: any[];
  /** Arguments of every roadmapNode.update call. */
  updateArgs: any[];
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

/** Mirrors Prisma: undefined fields are not sent to the database. */
function stripUndefined(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    // Prisma's JSON-null sentinel lands as a SQL NULL in the column.
    out[key] = value === Prisma.DbNull ? null : value;
  }
  return out;
}

function matchesWhere(node: FakeNode, where: any): boolean {
  if (!where) return true;
  if (where.id !== undefined) {
    if (typeof where.id === 'string') {
      if (node.id !== where.id) return false;
    } else if (Array.isArray(where.id?.in)) {
      if (!where.id.in.includes(node.id)) return false;
    }
  }
  if (where.roadmapId !== undefined && node.roadmapId !== where.roadmapId) return false;
  return true;
}

function createFakeTx(seed: { roadmaps?: any[]; nodes?: FakeNode[]; progress?: FakeProgress[] } = {}): FakeStore {
  const store: FakeStore = {
    roadmaps: clone(seed.roadmaps ?? []),
    nodes: clone(seed.nodes ?? []),
    progress: clone(seed.progress ?? []),
    writes: [],
    deleteManyArgs: [],
    createArgs: [],
    updateArgs: [],
    tx: null as unknown as FakeTx,
  };

  // Server ids continue after the seeded ones so new nodes never collide.
  let idCounter = store.nodes.length
    ? Math.max(0, ...store.nodes.map((n) => Number(/^srv-(\d+)$/.exec(n.id)?.[1]) || 0))
    : 0;
  const nextNodeId = () => `srv-${++idCounter}`;

  const findRoadmap = (where: any) => store.roadmaps.find((r) => r.courseId === where?.courseId || r.id === where?.id);

  store.tx = {
    roadmap: {
      findUnique: async (args: any) => {
        const found = findRoadmap(args.where);
        if (!found) return null;
        if (args.include?.nodes) {
          const nodes = store.nodes
            .filter((n) => n.roadmapId === found.id)
            .sort((a, b) => a.order - b.order);
          return clone({ ...found, nodes });
        }
        return clone(found);
      },
      create: async (args: any) => {
        store.writes.push('roadmap.create');
        const row = { id: `rm-${store.roadmaps.length + 1}`, isPublished: false, description: null, canvasConfig: null, ...stripUndefined(args.data) };
        store.roadmaps.push(row);
        return clone(row);
      },
      update: async (args: any) => {
        store.writes.push('roadmap.update');
        const row = findRoadmap(args.where);
        if (!row) throw new Error('roadmap.update: record not found');
        Object.assign(row, stripUndefined(args.data));
        return clone(row);
      },
    },
    roadmapNode: {
      findMany: async (args: any) => {
        return clone(store.nodes.filter((n) => matchesWhere(n, args.where)));
      },
      create: async (args: any) => {
        store.writes.push('roadmapNode.create');
        store.createArgs.push(clone(args));
        const row: FakeNode = {
          id: nextNodeId(),
          description: null,
          type: 'VIDEO_LESSON',
          order: 0,
          positionX: 0,
          positionY: 0,
          xpReward: 50,
          gemsReward: 5,
          isRequired: true,
          unlockType: 'PREVIOUS_COMPLETED',
          unlockScore: null,
          requiredNodeId: null,
          chapterId: null,
          lessonId: null,
          examId: null,
          config: null,
          ...stripUndefined(args.data),
        } as FakeNode;
        store.nodes.push(row);
        return clone(row);
      },
      update: async (args: any) => {
        store.writes.push('roadmapNode.update');
        store.updateArgs.push(clone(args));
        const row = store.nodes.find((n) => matchesWhere(n, args.where));
        if (!row) throw new Error('roadmapNode.update: record not found');
        Object.assign(row, stripUndefined(args.data));
        return clone(row);
      },
      deleteMany: async (args: any) => {
        store.writes.push('roadmapNode.deleteMany');
        store.deleteManyArgs.push(clone(args));
        const doomed = store.nodes.filter((n) => matchesWhere(n, args.where));
        const doomedIds = new Set(doomed.map((n) => n.id));
        store.nodes = store.nodes.filter((n) => !doomedIds.has(n.id));
        // onDelete: Cascade on UserNodeProgress.node
        store.progress = store.progress.filter((p) => !doomedIds.has(p.nodeId));
        return { count: doomed.length };
      },
    },
  };

  return store;
}

function seedNode(id: string, roadmapId: string, overrides: Partial<FakeNode> = {}): FakeNode {
  return {
    id,
    roadmapId,
    title: `Node ${id}`,
    description: null,
    type: 'VIDEO_LESSON',
    order: 0,
    positionX: 200,
    positionY: 150,
    xpReward: 50,
    gemsReward: 5,
    isRequired: true,
    unlockType: 'PREVIOUS_COMPLETED',
    unlockScore: null,
    requiredNodeId: null,
    chapterId: null,
    lessonId: null,
    examId: null,
    config: null,
    ...overrides,
  };
}

/** Chain srv-1 -> srv-2 -> srv-3 on roadmap rm-1, with progress on the first two. */
function createSeededStore(): FakeStore {
  return createFakeTx({
    roadmaps: [{ id: 'rm-1', courseId: 'course-1', title: 'مسیر آموزشی دوره', description: null, isPublished: true, canvasConfig: null }],
    nodes: [
      seedNode('srv-1', 'rm-1', { order: 1, positionY: 150 }),
      seedNode('srv-2', 'rm-1', { order: 2, positionY: 300, requiredNodeId: 'srv-1' }),
      seedNode('srv-3', 'rm-1', { order: 3, positionY: 450, requiredNodeId: 'srv-2' }),
    ],
    progress: [
      { id: 'p-1', userRoadmapId: 'ur-1', nodeId: 'srv-1', status: 'COMPLETED' },
      { id: 'p-2', userRoadmapId: 'ur-1', nodeId: 'srv-2', status: 'AVAILABLE' },
    ],
  });
}

const sameChainNodes = [
  { id: 'srv-1', title: 'Node srv-1', order: 1, positionX: 200, positionY: 150 },
  { id: 'srv-2', title: 'Node srv-2', order: 2, positionX: 200, positionY: 300, requiredNodeId: 'srv-1' },
  { id: 'srv-3', title: 'Node srv-3', order: 3, positionX: 200, positionY: 450, requiredNodeId: 'srv-2' },
];

const nodeIds = (store: FakeStore) => store.nodes.map((n) => n.id).sort();

describe('saveCourseRoadmap (diff-based 2-pass node sync)', () => {
  it('saving an unchanged roadmap keeps node ids and leaves every progress row intact', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, { courseId: 'course-1', nodes: sameChainNodes });
    // Regression rule: save twice, progress rows must be intact.
    await saveCourseRoadmap(store.tx, { courseId: 'course-1', nodes: sameChainNodes });

    assert.deepEqual(nodeIds(store), ['srv-1', 'srv-2', 'srv-3']);
    assert.equal(store.deleteManyArgs.length, 0, 'no node may be deleted');
    assert.equal(store.createArgs.length, 0, 'no node may be re-created');
    assert.deepEqual(
      store.progress.map((p) => [p.nodeId, p.status]),
      [
        ['srv-1', 'COMPLETED'],
        ['srv-2', 'AVAILABLE'],
      ]
    );
  });

  it('creates new nodes with client temp ids and resolves temp prerequisites to server ids', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [
        sameChainNodes[0],
        { id: 'temp-a', title: 'New A' },
        { id: 'temp-b', title: 'New B', requiredNodeId: 'temp-a' },
      ],
    });

    const created = store.createArgs.map((args) => args.data);
    assert.equal(created.length, 2);
    // srv-1 keeps its id; srv-2/srv-3 were not submitted so they are removed;
    // the two temp nodes got fresh server ids.
    assert.deepEqual(nodeIds(store), ['srv-1', 'srv-4', 'srv-5']);
    assert.ok(!created.some((data: any) => data.id), 'the server, not the client, assigns ids');
    assert.equal(store.deleteManyArgs.length, 1);
    assert.deepEqual(store.deleteManyArgs[0].where, { id: { in: ['srv-2', 'srv-3'] } });
    assert.equal(store.updateArgs.some((args) => args.where.id === 'srv-2' || args.where.id === 'srv-3'), false, 'removed nodes must not be updated');

    const formerTempB = store.nodes.find((n) => n.title === 'New B');
    const formerTempA = store.nodes.find((n) => n.title === 'New A');
    assert.equal(formerTempB.requiredNodeId, formerTempA.id);
    assert.equal(formerTempA.id.startsWith('srv-'), true);
    assert.ok(!formerTempA.requiredNodeId);
  });

  it('deletes only removed nodes; survivors keep their ids and progress, removed progress cascades', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [
        sameChainNodes[0],
        { id: 'srv-3', title: 'Node srv-3', order: 3, positionX: 200, positionY: 450, requiredNodeId: 'srv-1' },
      ],
    });

    assert.equal(store.deleteManyArgs.length, 1);
    assert.deepEqual(store.deleteManyArgs[0].where, { id: { in: ['srv-2'] } });
    assert.deepEqual(nodeIds(store), ['srv-1', 'srv-3']);
    // Survivors keep their progress rows; srv-2's progress cascaded away.
    assert.deepEqual(
      store.progress.map((p) => [p.nodeId, p.status]),
      [['srv-1', 'COMPLETED']]
    );
    assert.equal(store.nodes.find((n) => n.id === 'srv-3').requiredNodeId, 'srv-1');
  });

  it('rejects a cyclic graph with RoadmapCycleError and performs no writes at all', async () => {
    const store = createSeededStore();
    const nodesBefore = clone(store.nodes);
    const roadmapsBefore = clone(store.roadmaps);

    await assert.rejects(
      () =>
        saveCourseRoadmap(store.tx, {
          courseId: 'course-1',
          nodes: [
            { id: 'srv-1', title: 'A', requiredNodeId: 'srv-2' },
            { id: 'srv-2', title: 'B', requiredNodeId: 'srv-1' },
          ],
        }),
      (error: unknown) => {
        assert.ok(error instanceof RoadmapCycleError);
        assert.equal(error.code, 'CYCLIC_DEPENDENCY_DETECTED');
        assert.deepEqual([...error.cycleNodes].sort(), ['srv-1', 'srv-2']);
        return true;
      }
    );

    assert.deepEqual(store.writes, [], 'no write method may be called');
    assert.deepEqual(store.nodes, nodesBefore);
    assert.deepEqual(store.roadmaps, roadmapsBefore);
  });

  it('stores dangling and self prerequisites as null without error', async () => {
    const store = createSeededStore();

    const saved = await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [
        { id: 'srv-1', title: 'A', requiredNodeId: 'no-such-node' },
        { id: 'srv-2', title: 'B', requiredNodeId: 'srv-2' },
        { id: 'srv-3', title: 'C', requiredNodeId: 'srv-1' },
      ],
    });

    assert.deepEqual(
      saved.nodes.map((n) => [n.id, n.requiredNodeId]),
      [
        ['srv-1', null],
        ['srv-2', null],
        ['srv-3', 'srv-1'],
      ]
    );
  });

  it('does not hijack a node id that belongs to another roadmap', async () => {
    const store = createSeededStore();
    store.nodes.push(seedNode('other-1', 'rm-other', { title: 'Other roadmap node' }));
    const otherBefore = clone(store.nodes.find((n) => n.id === 'other-1'));

    await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [{ id: 'other-1', title: 'Hijack attempt' }],
    });

    assert.equal(store.createArgs.length, 1, 'a new node must be created');
    const created = store.nodes.find((n) => n.title === 'Hijack attempt');
    assert.ok(created);
    assert.notEqual(created.id, 'other-1');
    assert.equal(created.roadmapId, 'rm-1');
    assert.deepEqual(store.nodes.find((n) => n.id === 'other-1'), otherBefore);
    assert.equal(store.updateArgs.some((args) => args.where.id === 'other-1'), false, 'other-1 must never be updated');
  });

  it('applies the route defaults to a new node that only carries a title', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [{ title: 'Bare node' }],
    });

    const created = store.nodes.find((n) => n.title === 'Bare node');
    assert.ok(created);
    assert.equal(created.type, 'VIDEO_LESSON');
    assert.equal(created.xpReward, 50);
    assert.equal(created.gemsReward, 5);
    assert.equal(created.isRequired, true);
    assert.equal(created.unlockType, 'PREVIOUS_COMPLETED');
    assert.equal(created.order, 1);
    assert.equal(created.positionX, 200);
    assert.equal(created.positionY, 150);
  });

  it('keeps the route semantics for roadmap-level fields on update (absent = untouched, null = cleared; isPublished is never written)', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, { courseId: 'course-1', title: 'Renamed', nodes: sameChainNodes });

    const roadmap = store.roadmaps[0];
    assert.equal(roadmap.title, 'Renamed');
    // description / canvasConfig were absent -> unchanged
    assert.equal(roadmap.description, null);

    // A save never touches publish state (B5): the input field is ignored.
    await saveCourseRoadmap(store.tx, { courseId: 'course-1', description: null, canvasConfig: { zoom: 2 }, nodes: sameChainNodes });

    // title was absent this time -> unchanged from the previous save
    assert.equal(store.roadmaps[0].title, 'Renamed');
    assert.equal(store.roadmaps[0].isPublished, true, 'publish state must not change on save');
    assert.equal(store.roadmaps[0].description, null);
    assert.deepEqual(store.roadmaps[0].canvasConfig, { zoom: 2 });
  });

  it('creates the roadmap when the course has none, applying create-path defaults', async () => {
    const store = createFakeTx();

    const saved = await saveCourseRoadmap(store.tx, {
      courseId: 'course-new',
      nodes: [{ id: 'temp-a', title: 'A' }, { id: 'temp-b', title: 'B', requiredNodeId: 'temp-a' }],
    });

    assert.equal(store.roadmaps.length, 1);
    assert.equal(saved.title, 'مسیر آموزشی دوره');
    assert.equal(saved.isPublished, false, 'a new roadmap is a draft (A2)');
    assert.equal(store.createArgs.length, 2, 'nothing pre-existed, so both nodes are created');
    const [first, second] = saved.nodes;
    assert.equal(second.requiredNodeId, first.id);
    assert.ok(!first.id.startsWith('temp-'), 'temp ids are replaced by server ids');
  });

  it('a save without a nodes array leaves existing nodes untouched', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, { courseId: 'course-1', title: 'Only rename' });

    assert.deepEqual(nodeIds(store), ['srv-1', 'srv-2', 'srv-3']);
    assert.equal(store.deleteManyArgs.length, 0);
    assert.equal(store.progress.length, 2);
  });

  it('an explicitly empty nodes array clears the graph (distinct from an absent one)', async () => {
    const store = createSeededStore();

    const saved = await saveCourseRoadmap(store.tx, { courseId: 'course-1', nodes: [] });

    assert.deepEqual(nodeIds(store), []);
    assert.equal(store.deleteManyArgs.length, 1);
    assert.deepEqual(store.deleteManyArgs[0].where, { id: { in: ['srv-1', 'srv-2', 'srv-3'] } });
    assert.equal(store.progress.length, 0);
    assert.deepEqual(saved.nodes, []);
  });

  it('clears a node description when the payload sends null (regression: used to be a silent no-op)', async () => {
    const store = createSeededStore();
    store.nodes.find((n) => n.id === 'srv-1')!.description = 'old desc';

    await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [{ id: 'srv-1', title: 'A', description: null }],
    });

    const pass1 = store.updateArgs.find((args) => args.where.id === 'srv-1');
    assert.ok(pass1, 'srv-1 must be updated');
    assert.equal(Object.hasOwn(pass1.data, 'description'), true, 'description must be sent');
    assert.equal(pass1.data.description, null);
  });

  it('applies the schema default when type / unlockType are absent, and rejects unknown values (R4)', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, { courseId: 'course-1', nodes: [{ title: 'Absent' }] });
    const absent = store.nodes.find((n) => n.title === 'Absent')!;
    assert.equal(absent.type, 'VIDEO_LESSON');
    assert.equal(absent.unlockType, 'PREVIOUS_COMPLETED');

    for (const bad of [
      { title: 'Empty strings', type: '', unlockType: '' },
      { title: 'Unknown values', type: 'NOT_A_TYPE', unlockType: 'WHATEVER' },
    ]) {
      await assert.rejects(
        () => saveCourseRoadmap(store.tx, { courseId: 'course-1', nodes: [bad] }),
        (error: unknown) => {
          assert.ok(error instanceof RoadmapSaveValidationError);
          assert.equal(error.code, 'INVALID_ROADMAP_PAYLOAD');
          return true;
        }
      );
    }
  });

  it('keeps a valid type / unlockType exactly as submitted', async () => {
    const store = createSeededStore();

    await saveCourseRoadmap(store.tx, {
      courseId: 'course-1',
      nodes: [{ title: 'Boss', type: 'BOSS_BATTLE', unlockType: 'MIN_SCORE', unlockScore: 80 }],
    });

    const created = store.nodes.find((n) => n.title === 'Boss');
    assert.equal(created.type, 'BOSS_BATTLE');
    assert.equal(created.unlockType, 'MIN_SCORE');
    assert.equal(created.unlockScore, 80);
  });

  it('rejects a payload that repeats a client id, before any write', async () => {
    const store = createSeededStore();
    const nodesBefore = clone(store.nodes);

    await assert.rejects(
      () =>
        saveCourseRoadmap(store.tx, {
          courseId: 'course-1',
          nodes: [
            { id: 'temp-a', title: 'first' },
            { id: 'temp-a', title: 'second' },
          ],
        }),
      (error: unknown) => {
        assert.ok(error instanceof RoadmapSaveValidationError);
        assert.equal(error.code, 'INVALID_ROADMAP_PAYLOAD');
        assert.match(error.message, /temp-a/);
        return true;
      }
    );

    assert.deepEqual(store.writes, [], 'no write method may be called');
    assert.deepEqual(store.nodes, nodesBefore);
  });

  it('rejects duplicate ids that would otherwise look like a cycle (no false CYCLIC_DEPENDENCY_DETECTED)', async () => {
    const store = createSeededStore();

    await assert.rejects(
      () =>
        saveCourseRoadmap(store.tx, {
          courseId: 'course-1',
          nodes: [
            { id: 'temp-a', requiredNodeId: 'srv-1' },
            { id: 'temp-a' },
            { id: 'srv-1', requiredNodeId: 'temp-a' },
          ],
        }),
      (error: unknown) => {
        assert.ok(error instanceof RoadmapSaveValidationError);
        assert.ok(!(error instanceof RoadmapCycleError), 'must not be reported as a cycle');
        return true;
      }
    );
  });
});
