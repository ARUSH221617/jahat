import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import fastifyJwt from '@fastify/jwt';
import { prisma } from '../src/database/index.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { authenticate, requireRoles } from '../src/middleware/auth.js';

describe('AuthService & Auth Middleware', () => {
  const originalEnv = {
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_PROXY: process.env.TELEGRAM_PROXY,
    TELEGRAM_PROXY_URL: process.env.TELEGRAM_PROXY_URL,
    HTTPS_PROXY: process.env.HTTPS_PROXY,
    HTTP_PROXY: process.env.HTTP_PROXY,
    INTERNAL_SERVICE_KEY: process.env.INTERNAL_SERVICE_KEY,
    BALE_GATEWAY_USERNAME: process.env.BALE_GATEWAY_USERNAME,
    BALE_GATEWAY_PASSWORD: process.env.BALE_GATEWAY_PASSWORD,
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
    for (const [key, val] of Object.entries(originalEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  it('normalizes Iranian mobile numbers and Bale E.164 numbers accurately', () => {
    assert.equal(AuthService.normalizeMobile(' +989123456789 '), '09123456789');
    assert.equal(AuthService.normalizeMobile('989123456789'), '09123456789');
    assert.equal(AuthService.normalizeMobile('09123456789'), '09123456789');

    assert.equal(AuthService.normalizeBalePhone('09123456789'), '+989123456789');
    assert.equal(AuthService.normalizeBalePhone('00989123456789'), '+989123456789');
    assert.equal(AuthService.normalizeBalePhone('+989123456789'), '+989123456789');
    assert.equal(AuthService.normalizeBalePhone('989123456789'), '+989123456789');
  });

  it('sendTelegramOtp throws when bot token is missing and succeeds with mocked fetch', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_PROXY;
    delete process.env.TELEGRAM_PROXY_URL;
    delete process.env.HTTPS_PROXY;
    delete process.env.HTTP_PROXY;

    await assert.rejects(
      () => AuthService.sendTelegramOtp('123456', 654321),
      /TELEGRAM_BOT_TOKEN environment variable is required/
    );

    const fetchMock = mock.method(globalThis, 'fetch', async (url: string | URL | Request, init?: RequestInit) => {
      assert.equal(String(url), 'https://api.telegram.org/botbot-secret/sendMessage');
      const body = JSON.parse(String(init?.body));
      assert.equal(body.chat_id, '123456');
      assert.ok(String(body.text).includes('654321'));
      return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const result = await AuthService.sendTelegramOtp('123456', 654321, { botToken: 'bot-secret' });
    assert.equal(fetchMock.mock.callCount(), 1);
    assert.deepEqual(result, { success: true, message: 'OTP sent via Telegram' });
  });

  it('sendOtp enforces login/register flow guards and upserts OTP with mocked Prisma', async () => {
    stubPrisma(prisma.user, 'findUnique', (async () => null) as any);
    await assert.rejects(
      () => AuthService.sendOtp('09120000001', 'login'),
      /یافت نشد/
    );

    stubPrisma(prisma.user, 'findUnique', (async () => ({ id: 'u1', mobile: '09120000001' })) as any);
    await assert.rejects(
      () => AuthService.sendOtp('09120000001', 'register'),
      /قبلا ثبت شده/
    );

    delete process.env.BALE_GATEWAY_USERNAME;
    delete process.env.BALE_GATEWAY_PASSWORD;

    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'u1',
      mobile: '09120000002',
      telegramId: null,
    })) as any);
    const upsertMock = stubPrisma(prisma.otp, 'upsert', (async (args: any) => {
      assert.equal(args.where.mobile, '09120000002');
      assert.ok(args.create.code >= 100000 && args.create.code < 1000000);
      return args.create;
    }) as any);
    stubPrisma(prisma.setting, 'findMany', (async () => []) as any);

    const res = await AuthService.sendOtp('+989120000002', 'login');
    assert.equal(upsertMock.mock.callCount(), 1);
    assert.deepEqual(res, { success: true, message: 'OTP sent successfully.' });
  });

  it('authenticate rejects missing credentials and accepts valid internal service key', async () => {
    process.env.INTERNAL_SERVICE_KEY = 'internal-secret-key';

    const app = Fastify();
    await app.register(fastifyJwt, { secret: 'test-jwt-secret' });

    app.get('/protected', { preHandler: [authenticate] }, async (request) => {
      return { user: request.authUser, internal: request.internalService };
    });

    const unauthRes = await app.inject({ method: 'GET', url: '/protected' });
    assert.equal(unauthRes.statusCode, 401);

    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'user-42',
      mobile: '09123334455',
      role: 'USER',
      name: 'Ali',
    })) as any);

    const internalRes = await app.inject({
      method: 'GET',
      url: '/protected',
      headers: {
        'x-internal-service-key': 'internal-secret-key',
        'x-user-id': 'user-42',
      },
    });
    assert.equal(internalRes.statusCode, 200);
    const body = internalRes.json();
    assert.equal(body.user.id, 'user-42');
    assert.equal(body.internal.name, 'master-internal-service');

    await app.close();
  });

  it('authenticate verifies JWT + active DeviceSession and requireRoles enforces RBAC', async () => {
    const app = Fastify();
    await app.register(fastifyJwt, { secret: 'test-jwt-secret' });

    app.get('/admin-only', { preHandler: [requireRoles('ADMIN')] }, async (request) => {
      return { ok: true, role: request.authUser?.role };
    });

    const token = app.jwt.sign({ id: 'u-1', mobile: '09121112233', role: 'USER' });

    // Expired session -> 401
    stubPrisma(prisma.deviceSession, 'findUnique', (async () => ({
      id: 's1',
      sessionToken: token,
      expiresAt: new Date(Date.now() - 60_000),
    })) as any);
    const expiredRes = await app.inject({
      method: 'GET',
      url: '/admin-only',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(expiredRes.statusCode, 401);

    // Valid session but USER role -> 403
    stubPrisma(prisma.deviceSession, 'findUnique', (async () => ({
      id: 's1',
      sessionToken: token,
      expiresAt: new Date(Date.now() + 60_000),
    })) as any);
    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'u-1',
      mobile: '09121112233',
      role: 'USER',
      name: 'Student',
    })) as any);

    const forbiddenRes = await app.inject({
      method: 'GET',
      url: '/admin-only',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(forbiddenRes.statusCode, 403);

    // Valid session with ADMIN role -> 200
    stubPrisma(prisma.user, 'findUnique', (async () => ({
      id: 'u-1',
      mobile: '09121112233',
      role: 'ADMIN',
      name: 'Admin',
    })) as any);

    const okRes = await app.inject({
      method: 'GET',
      url: '/admin-only',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(okRes.statusCode, 200);
    assert.deepEqual(okRes.json(), { ok: true, role: 'ADMIN' });

    await app.close();
  });
});
