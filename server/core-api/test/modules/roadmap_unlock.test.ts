import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateUnlock, resolvePrerequisite } from '../../src/modules/roadmaps/roadmap_builder.service.js';

/**
 * Unlock evaluation for every `unlockType` in data-model.md §3.4, including
 * the "no requiredNodeId → previous in order" fallback.
 */

function node(overrides: Record<string, unknown> = {}) {
  return {
    id: 'n',
    unlockType: 'PREVIOUS_COMPLETED' as string,
    unlockScore: null as number | null,
    requiredNodeId: null as string | null,
    order: 1,
    ...overrides,
  };
}

function progress(overrides: Record<string, unknown> = {}) {
  return { status: 'LOCKED', score: null as number | null, stars: 0, ...overrides };
}

describe('evaluateUnlock (unlockType rules)', () => {
  it('PREVIOUS_COMPLETED: unlocked when the prerequisite is COMPLETED', () => {
    assert.equal(
      evaluateUnlock(node({ unlockType: 'PREVIOUS_COMPLETED' }), progress({ status: 'COMPLETED' })),
      true
    );
    assert.equal(
      evaluateUnlock(node({ unlockType: 'PREVIOUS_COMPLETED' }), progress({ status: 'AVAILABLE' })),
      false
    );
  });

  it('PREVIOUS_COMPLETED with no prerequisite at all (first node): unlocked', () => {
    assert.equal(evaluateUnlock(node({ unlockType: 'PREVIOUS_COMPLETED' }), null), true);
  });

  it('MIN_SCORE: unlocked when the prerequisite score meets unlockScore', () => {
    const rule = node({ unlockType: 'MIN_SCORE', unlockScore: 80 });
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', score: 85 })), true);
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', score: 75 })), false);
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED' })), false, 'no score is not enough');
  });

  it('MIN_SCORE without unlockScore: falls back to the 60 default used by sync', () => {
    const rule = node({ unlockType: 'MIN_SCORE', unlockScore: null });
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', score: 60 })), true);
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', score: 59 })), false);
  });

  it('STARS_COUNT: unlockScore is a star threshold', () => {
    const rule = node({ unlockType: 'STARS_COUNT', unlockScore: 2 });
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', stars: 2 })), true);
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', stars: 3 })), true);
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', stars: 1 })), false);
  });

  it('MANUAL_BY_ADMIN: never unlocked automatically', () => {
    const rule = node({ unlockType: 'MANUAL_BY_ADMIN' });
    assert.equal(evaluateUnlock(rule, progress({ status: 'COMPLETED', score: 100, stars: 3 })), false);
    assert.equal(evaluateUnlock(rule, null), false);
  });
});

describe('resolvePrerequisite (requiredNodeId with previous-in-order fallback)', () => {
  const nodes = [
    node({ id: 'a', order: 1 }),
    node({ id: 'b', order: 2 }),
    node({ id: 'c', order: 3, requiredNodeId: 'a' }),
  ];
  const prerequisiteId = (subject: ReturnType<typeof node>, list: ReturnType<typeof node>[]) =>
    resolvePrerequisite(subject, list)?.id ?? null;

  it('uses requiredNodeId when it points at a node in the roadmap', () => {
    assert.equal(prerequisiteId(nodes[2], nodes), 'a');
  });

  it('falls back to the previous node in order when requiredNodeId is not set', () => {
    assert.equal(prerequisiteId(nodes[1], nodes), 'a');
  });

  it('falls back to the previous node in order when requiredNodeId points outside the roadmap', () => {
    const dangling = node({ id: 'd', order: 3, requiredNodeId: 'not-here' });
    assert.equal(prerequisiteId(dangling, [...nodes, dangling]), 'c');
  });

  it('returns null for the first node in order', () => {
    assert.equal(prerequisiteId(nodes[0], nodes), null);
  });
});
