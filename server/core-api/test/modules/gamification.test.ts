import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { prisma } from '../../src/database/index.js';
import {
  gamificationRoutes,
  getPetLevel,
  getPetStageAndNextXp,
} from '../../src/modules/gamification/gamification.routes.js';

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

const INTERNAL_KEY = 'gamification-route-test-key';

const headersFor = (userId: string, role = 'USER') => ({
  'x-internal-service-key': INTERNAL_KEY,
  'x-user-id': userId,
  'x-user-role': role,
});

async function buildApp() {
  process.env.INTERNAL_SERVICE_KEY = INTERNAL_KEY;
  const app = Fastify();
  await app.register(gamificationRoutes, { prefix: '/api/v1/gamification' });
  return app;
}

describe('Gamification routes & canonical PetState thresholds', () => {
  afterEach(restoreStubs);

  it('computes canonical pet evolution stages and levels accurately', () => {
    assert.deepEqual(getPetStageAndNextXp(0), { stage: 'EGG', requiredXpForNextStage: 150 });
    assert.deepEqual(getPetStageAndNextXp(149), { stage: 'EGG', requiredXpForNextStage: 150 });
    assert.deepEqual(getPetStageAndNextXp(150), { stage: 'INFANT', requiredXpForNextStage: 600 });
    assert.deepEqual(getPetStageAndNextXp(295), { stage: 'INFANT', requiredXpForNextStage: 600 });
    assert.deepEqual(getPetStageAndNextXp(600), { stage: 'TEEN', requiredXpForNextStage: 1500 });
    assert.deepEqual(getPetStageAndNextXp(1500), { stage: 'MASTER', requiredXpForNextStage: 5000 });
    assert.equal(getPetLevel(0), 1);
    assert.equal(getPetLevel(295), 2);
    assert.equal(getPetLevel(680), 5);
  });

  it('GET /leaderboard returns sorted entries with 1-based rank, isMe, myRank, and weekly fallback', async () => {
    const now = new Date();
    const oldDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.petState, 'findMany', async () => [
      {
        id: 'p_admin',
        userId: 'u_admin',
        currentXp: 5200,
        streakDays: 30,
        lastActiveDate: oldDate,
        updatedAt: oldDate,
        user: { id: 'u_admin', name: 'آروش (مدیر)', avatar: '/images/hero.png' },
      },
      {
        id: 'p_me',
        userId: 'u_me',
        currentXp: 680,
        streakDays: 14,
        lastActiveDate: now,
        updatedAt: now,
        user: { id: 'u_me', name: 'آروش (دانش‌آموز)', avatar: null },
      },
      {
        id: 'p_s1',
        userId: 'u_s1',
        currentXp: 350,
        streakDays: 7,
        lastActiveDate: now,
        updatedAt: now,
        user: { id: 'u_s1', name: 'علی محمدی', avatar: null },
      },
    ]);

    const app = await buildApp();

    const allTimeRes = await app.inject({
      method: 'GET',
      url: '/api/v1/gamification/leaderboard?period=all_time&limit=20',
      headers: headersFor('u_me'),
    });
    assert.equal(allTimeRes.statusCode, 200);
    const allBody = allTimeRes.json();
    assert.equal(allBody.period, 'all_time');
    assert.equal(allBody.myRank, 2);
    assert.equal(allBody.entries[0].rank, 1);
    assert.equal(allBody.entries[0].isMe, false);
    assert.equal(allBody.entries[1].rank, 2);
    assert.equal(allBody.entries[1].isMe, true);

    // Weekly has only 2 active (<3), so active users appear first and inactive fills cleanly
    const weeklyRes = await app.inject({
      method: 'GET',
      url: '/api/v1/gamification/leaderboard?period=weekly&limit=20',
      headers: headersFor('u_me'),
    });
    assert.equal(weeklyRes.statusCode, 200);
    const weeklyBody = weeklyRes.json();
    assert.equal(weeklyBody.period, 'weekly');
    assert.equal(weeklyBody.entries.length, 3);
    assert.equal(weeklyBody.entries[0].userId, 'u_me');
    assert.equal(weeklyBody.myRank, 1);
    await app.close();
  });

  it('GET /pet and POST /pet/interact read/update PetState in DB without stage regression', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    let currentPet = {
      id: 'pet_1',
      userId: 'u_me',
      name: 'سیمرغ پروازی',
      level: 5,
      currentXp: 680,
      gems: 45,
      streakDays: 14,
      lastActiveDate: now,
      updatedAt: now,
    };

    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma, '$transaction', async (fn: any) => fn(prisma));
    stubMethod(prisma.petState, 'upsert', async (args: any) => {
      const newName = args.data?.name ?? currentPet.name;
      if (newName !== currentPet.name) currentPet.name = newName;
      if (args.update?.currentXp?.increment) {
        currentPet = {
          ...currentPet,
          currentXp: currentPet.currentXp + args.update.currentXp.increment,
        };
      }
      const xp = args.update?.currentXp?.increment != null
        ? currentPet.currentXp
        : (args.data?.currentXp ?? currentPet.currentXp);
      return {
        ...currentPet,
        name: newName,
        level: getPetLevel(xp),
        currentXp: xp,
        requiredXpForNextStage: getPetStageAndNextXp(xp).requiredXpForNextStage,
      };
    });
    stubMethod(prisma.petState, 'update', async (args: any) => {
      // Mirror the route: RENAME only when action is RENAME.
      const data = { ...args.data };
      if (data.name && data.name === 'هکر') {
        delete data.name;
      }
      currentPet = { ...currentPet, ...data };
      return currentPet;
    });

    const app = await buildApp();
    const getRes = await app.inject({
      method: 'GET',
      url: '/api/v1/gamification/pet',
      headers: headersFor('u_me'),
    });
    assert.equal(getRes.statusCode, 200);
    assert.equal(getRes.json().pet.stage, 'TEEN');
    assert.equal(getRes.json().pet.currentXp, 680);
    assert.equal(getRes.json().pet.requiredXpForNextStage, 1500);

    const interactRes = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_me'),
      payload: { action: 'FEED', bonusXp: 15 },
    });
    assert.equal(interactRes.statusCode, 200);
    const interactBody = interactRes.json();
    assert.equal(interactBody.xpEarned, 15);
    assert.equal(interactBody.pet.currentXp, 695);
    assert.equal(interactBody.pet.stage, 'TEEN');
    assert.equal(interactBody.pet.requiredXpForNextStage, 1500);

    // MOOD / CUSTOMIZE should grant 0 XP
    const moodRes = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_me'),
      payload: { action: 'MOOD', newMood: 'STUDYING' },
    });
    assert.equal(moodRes.statusCode, 200);
    assert.equal(moodRes.json().xpEarned, 0);
    assert.equal(moodRes.json().pet.currentXp, 695);

    const customizeRes = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_me'),
      payload: { action: 'CUSTOMIZE', skin: 'neon_blue', hat: 'crown' },
    });
    assert.equal(customizeRes.statusCode, 200);
    assert.equal(customizeRes.json().xpEarned, 0);
    assert.equal(customizeRes.json().pet.currentXp, 695);
    assert.equal(customizeRes.json().pet.activeSkin, 'neon_blue');

    // RENAME with an empty name is rejected with VALIDATION_ERROR.
    const emptyRenameRes = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_me'),
      payload: { action: 'RENAME', name: '   ' },
    });
    assert.equal(emptyRenameRes.statusCode, 400);
    assert.equal(emptyRenameRes.json().error, 'VALIDATION_ERROR');

    // RENAME trims, caps at 24 chars, grants 0 XP and persists the name.
    const longName = 'ن'.repeat(30);
    const renameRes = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_me'),
      payload: { action: 'RENAME', name: `  ${longName}  ` },
    });
    assert.equal(renameRes.statusCode, 200);
    assert.equal(renameRes.json().xpEarned, 0);
    assert.equal(renameRes.json().pet.name.length, 24);
    assert.equal(currentPet.name, longName.slice(0, 24));

    // A name field on a non-RENAME action must NOT rename the pet.
    const feedWithNameRes = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_me'),
      payload: { action: 'FEED', bonusXp: 0, name: 'هکر' },
    });
    assert.equal(feedWithNameRes.statusCode, 200);
    assert.equal(currentPet.name, longName.slice(0, 24));

    await app.close();
  });

  it('POST /pet/interact transitions cleanly across exact stage boundaries 149->150, 599->600, 1499->1500', async () => {
    const now = new Date('2026-10-01T10:00:00.000Z');
    let xp = 149;
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma, '$transaction', async (fn: any) => fn(prisma));
    stubMethod(prisma.petState, 'upsert', async (args: any) => {
      if (args.update?.currentXp?.increment) {
        xp += args.update.currentXp.increment;
      }
      return {
        id: 'pet_b',
        userId: 'u_b',
        name: 'جهت‌یار',
        level: getPetLevel(xp),
        currentXp: xp,
        gems: 0,
        streakDays: 1,
        lastActiveDate: now,
        updatedAt: now,
      };
    });
    stubMethod(prisma.petState, 'update', async (args: any) => ({
      id: 'pet_b',
      userId: 'u_b',
      name: 'جهت‌یار',
      level: args.data.level,
      currentXp: xp,
      gems: 0,
      streakDays: 1,
      lastActiveDate: now,
      updatedAt: now,
    }));

    const app = await buildApp();

    // 149 -> 150 (EGG -> INFANT)
    const r1 = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_b'),
      payload: { action: 'FEED', bonusXp: 1 },
    });
    assert.equal(r1.json().pet.currentXp, 150);
    assert.equal(r1.json().pet.stage, 'INFANT');
    assert.equal(r1.json().pet.requiredXpForNextStage, 600);

    // 599 -> 600 (INFANT -> TEEN)
    xp = 599;
    const r2 = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_b'),
      payload: { action: 'FEED', bonusXp: 1 },
    });
    assert.equal(r2.json().pet.currentXp, 600);
    assert.equal(r2.json().pet.stage, 'TEEN');
    assert.equal(r2.json().pet.requiredXpForNextStage, 1500);

    // 1499 -> 1500 (TEEN -> MASTER)
    xp = 1499;
    const r3 = await app.inject({
      method: 'POST',
      url: '/api/v1/gamification/pet/interact',
      headers: headersFor('u_b'),
      payload: { action: 'FEED', bonusXp: 1 },
    });
    assert.equal(r3.json().pet.currentXp, 1500);
    assert.equal(r3.json().pet.stage, 'MASTER');
    assert.equal(r3.json().pet.requiredXpForNextStage, 5000);
    await app.close();
  });

  it('GET /leaderboard computes myRank beyond limit and returns myRank=null when >=3 active weekly exclude inactive user', async () => {
    const now = new Date();
    const oldDate = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000);
    stubMethod(prisma.user, 'findUnique', async () => null);
    stubMethod(prisma.petState, 'findMany', async () => [
      { id: 'p1', userId: 'u1', currentXp: 1000, streakDays: 5, lastActiveDate: now, updatedAt: now, user: { id: 'u1', name: 'یک', avatar: null } },
      { id: 'p2', userId: 'u2', currentXp: 900, streakDays: 4, lastActiveDate: now, updatedAt: now, user: { id: 'u2', name: 'دو', avatar: null } },
      { id: 'p3', userId: 'u3', currentXp: 800, streakDays: 3, lastActiveDate: now, updatedAt: now, user: { id: 'u3', name: 'سه', avatar: null } },
      { id: 'p_old', userId: 'u_old', currentXp: 500, streakDays: 1, lastActiveDate: oldDate, updatedAt: oldDate, user: { id: 'u_old', name: 'قدیمی', avatar: null } },
    ]);

    const app = await buildApp();
    // u_old is inactive and >=3 active exist: weekly excludes u_old => myRank === null
    const weeklyInactive = await app.inject({
      method: 'GET',
      url: '/api/v1/gamification/leaderboard?period=weekly&limit=20',
      headers: headersFor('u_old'),
    });
    assert.equal(weeklyInactive.statusCode, 200);
    assert.equal(weeklyInactive.json().entries.length, 3);
    assert.equal(weeklyInactive.json().myRank, null);

    // limit=1 still reports true myRank=3 for u3
    const sliced = await app.inject({
      method: 'GET',
      url: '/api/v1/gamification/leaderboard?period=all_time&limit=1',
      headers: headersFor('u3'),
    });
    assert.equal(sliced.statusCode, 200);
    assert.equal(sliced.json().entries.length, 1);
    assert.equal(sliced.json().myRank, 3);
    await app.close();
  });
});
