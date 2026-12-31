import { describe, it, before, after, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Fastify from 'fastify';
import { biomeAgentRoutes } from '../src/api/biome-agent/index.js';
import { modelProviderManager } from '../src/providers/index.js';

const MINIMAL_SEAMLESS_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1659 948" width="1659" height="948">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#DCEEF8"/>
      <stop offset="100%" stop-color="#F6FAFC"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="1659" height="948" fill="url(#sky)"/>
  <path d="M 0 640 L 1659 640 L 1659 948 L 0 948 Z" fill="#C7DFD0"/>
</svg>`;

describe('AI Service Routes (biome-agent & quiz)', () => {
  const originalOpenAiKey = process.env.OPENAI_API_KEY;
  let quizRoutes: typeof import('../src/api/quiz/index.js').quizRoutes;
  let ragEngine: typeof import('../src/rag/index.js').ragEngine;

  before(async () => {
    if (!process.env.OPENAI_API_KEY) {
      process.env.OPENAI_API_KEY = 'test-offline-key';
    }
    const quizMod = await import('../src/api/quiz/index.js');
    const ragMod = await import('../src/rag/index.js');
    quizRoutes = quizMod.quizRoutes;
    ragEngine = ragMod.ragEngine;
  });

  after(async () => {
    if (ragEngine) {
      await ragEngine.close().catch(() => {});
    }
    if (originalOpenAiKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalOpenAiKey;
    }
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('POST /generate on biomeAgentRoutes returns 400 on short prompt', async () => {
    const app = Fastify();
    await app.register(biomeAgentRoutes);

    const res = await app.inject({
      method: 'POST',
      url: '/generate',
      payload: { prompt: 'hi' },
    });

    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error, 'Invalid biome generate request');
    await app.close();
  });

  it('POST /validate on biomeAgentRoutes rejects empty SVG (400) and evaluates a 1659x948 SVG offline (200)', async () => {
    const app = Fastify();
    await app.register(biomeAgentRoutes);

    const emptyRes = await app.inject({
      method: 'POST',
      url: '/validate',
      payload: { svg: '' },
    });
    assert.equal(emptyRes.statusCode, 400);

    const validRes = await app.inject({
      method: 'POST',
      url: '/validate',
      payload: {
        svg: MINIMAL_SEAMLESS_SVG,
        tintColor: '#2D38C8',
        tintOpacity: 0.12,
        includePreview: true,
      },
    });

    assert.equal(validRes.statusCode, 200);
    const body = validRes.json();
    assert.equal(body.valid, true);
    assert.equal(body.seam.pass, true);
    assert.equal(body.corridor.pass, true);
    assert.equal(body.darkAndTint.pass, true);
    assert.ok(body.score >= 85);
    assert.ok(String(body.preview?.webpBase64).startsWith('data:image/webp;base64,'));

    await app.close();
  });

  it('POST /generate on quizRoutes validates required context (400) and generates quiz via mocked RAG + provider fallback (200)', async () => {
    const app = Fastify();
    await app.register(quizRoutes);

    const badRes = await app.inject({
      method: 'POST',
      url: '/generate',
      payload: { numQuestions: 3 },
    });
    assert.equal(badRes.statusCode, 400);

    const searchMock = mock.method(ragEngine, 'search', async () => [
      {
        id: 'chunk-1',
        sourceType: 'lesson' as const,
        sourceId: 'lesson-1',
        title: 'مشتق',
        content: 'مشتق تابع ثابت برابر صفر است.',
        similarity: 0.92,
      },
    ]);

    const fakeQuizObject = {
      title: 'آزمون مشتق',
      description: 'ارزیابی مفاهیم پایه مشتق',
      questions: [
        {
          id: 'q1',
          text: 'مشتق عدد ثابت چیست؟',
          options: [
            { id: 'A', text: 'صفر' },
            { id: 'B', text: 'یک' },
            { id: 'C', text: 'بی‌نهایت' },
            { id: 'D', text: 'خود عدد' },
          ],
          correctOptionId: 'A',
          explanation: 'نرخ تغییر مقدار ثابت صفر است.',
          difficulty: 'EASY' as const,
        },
      ],
    };

    const providerMock = mock.method(
      modelProviderManager,
      'executeWithFallback',
      async () => ({
        result: { object: fakeQuizObject },
        provider: {
          id: 'openai-primary',
          name: 'Mock Provider',
          type: 'openai' as const,
          model: 'mock-model',
          priority: 1,
          enabled: true,
        },
      })
    );

    const okRes = await app.inject({
      method: 'POST',
      url: '/generate',
      payload: {
        topic: 'مشتق تابع ثابت',
        lessonId: 'lesson-1',
        numQuestions: 1,
        difficulty: 'EASY',
      },
    });

    assert.equal(okRes.statusCode, 200);
    const body = okRes.json();
    assert.equal(body.success, true);
    assert.equal(body.data.title, 'آزمون مشتق');
    assert.equal(body.data.questions.length, 1);
    assert.equal(searchMock.mock.callCount(), 1);
    assert.equal(providerMock.mock.callCount(), 1);

    await app.close();
  });
});
