import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import Fastify from 'fastify';
import { aiRoutes } from '../../src/modules/ai/ai.routes.js';
import {
  computeManifestEtag,
  ifNoneMatchMatches,
  isValidTinyAsrManifest,
  type TinyAsrManifest,
} from '../../src/modules/ai/tinyasr-manifest.js';

function createSampleManifest(): TinyAsrManifest {
  return {
    manifestVersion: '2026.12.99',
    engineVersion: 'deadbeef1234',
    updatedAt: '2026-12-30T10:00:00Z',
    lidModel: {
      id: 'tinylid',
      version: '2',
      sizeBytes: 4200000,
      sha256: 'a'.repeat(64),
      url: 'https://models.example.com/tinyasr/v1/tinylid.bin.gz',
      compression: 'gzip',
    },
    models: [
      {
        code: 'fa',
        packId: 'fa',
        nameEn: 'Persian',
        nameNative: 'فارسی',
        script: 'Arabic',
        isRtl: true,
        version: '2',
        sizeBytes: 35000000,
        sha256: 'b'.repeat(64),
        url: 'https://models.example.com/tinyasr/v1/models/fa.bin.gz',
        compression: 'gzip',
        werFleurs: 5.5,
        cerFleurs: 1.9,
      },
    ],
  };
}

describe('GET /api/v1/ai/stt/models', () => {
  const originalCdnBaseUrl = process.env.TINYASR_CDN_BASE_URL;
  const originalEngineVersion = process.env.TINYASR_ENGINE_VERSION;

  afterEach(() => {
    if (originalCdnBaseUrl === undefined) delete process.env.TINYASR_CDN_BASE_URL;
    else process.env.TINYASR_CDN_BASE_URL = originalCdnBaseUrl;

    if (originalEngineVersion === undefined) delete process.env.TINYASR_ENGINE_VERSION;
    else process.env.TINYASR_ENGINE_VERSION = originalEngineVersion;
  });

  it('returns 200 with valid manifest structure, SHA-256 ETag, and Cache-Control', async () => {
    const app = Fastify({ logger: false });
    await app.register(aiRoutes, {
      prefix: '/api/v1/ai',
      manifestLoader: async () => null,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/ai/stt/models',
    });

    assert.equal(res.statusCode, 200);
    const etag = res.headers['etag'];
    assert.equal(typeof etag, 'string');
    assert.match(String(etag), /^"[0-9a-f]{64}"$/);

    const expectedEtag = `"${crypto.createHash('sha256').update(res.body, 'utf8').digest('hex')}"`;
    assert.equal(etag, expectedEtag);
    assert.equal(res.headers['cache-control'], 'public, max-age=3600');
    assert.equal(res.headers['vary'], 'Accept-Encoding');

    const body = res.json<TinyAsrManifest>();
    assert.equal(typeof body.manifestVersion, 'string');
    assert.equal(body.engineVersion, 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84');
    assert.equal(typeof body.updatedAt, 'string');
    assert.equal(body.lidModel.id, 'tinylid');
    assert.equal(body.lidModel.sizeBytes, 3878012);
    assert.equal(body.vadModel?.id, 'silero_vad');
    assert.equal(body.vadModel?.sizeBytes, 1936861);
    assert.equal(body.paraModel?.id, 'tinypar');
    assert.equal(body.paraModel?.sizeBytes, 714848);
    assert.ok(body.models.length > 0);
    const fa = body.models.find((m) => m.code === 'fa');
    assert.ok(fa, 'default catalog must include Persian (fa)');
    assert.equal(fa.packId, 'fa');
    assert.equal(fa.isRtl, true);
    assert.equal(fa.compression, 'gzip');
    assert.ok(fa.url.endsWith('/tinyasr/v1/models/fa.tzf.gz'));
    const en = body.models.find((m) => m.code === 'en');
    assert.ok(en, 'default catalog must include English (en)');
    assert.equal(en.packId, 'en-ru-uk');
    assert.ok(en.url.endsWith('/tinyasr/v1/models/en-ru-uk.tzf.gz'));

    await app.close();
  });

  it('returns 304 when If-None-Match matches ETag (exact, weak W/, and comma-list)', async () => {
    const app = Fastify({ logger: false });
    await app.register(aiRoutes, {
      prefix: '/api/v1/ai',
      manifestLoader: async () => createSampleManifest(),
    });

    const first = await app.inject({
      method: 'GET',
      url: '/api/v1/ai/stt/models',
    });
    assert.equal(first.statusCode, 200);
    const etag = String(first.headers['etag']);

    for (const ifNoneMatch of [
      etag,
      `W/${etag}`,
      `"other-etag", ${etag}`,
      `"other-etag", W/${etag}, "another"`,
      '*',
    ]) {
      const conditional = await app.inject({
        method: 'GET',
        url: '/api/v1/ai/stt/models',
        headers: { 'if-none-match': ifNoneMatch },
      });
      assert.equal(conditional.statusCode, 304, `expected 304 for If-None-Match: ${ifNoneMatch}`);
      assert.equal(conditional.body, '');
      assert.equal(conditional.headers['etag'], etag);
      assert.equal(conditional.headers['cache-control'], 'public, max-age=3600');
    }

    await app.close();
  });

  it('returns 200 when If-None-Match does not match', async () => {
    const app = Fastify({ logger: false });
    await app.register(aiRoutes, {
      prefix: '/api/v1/ai',
      manifestLoader: async () => createSampleManifest(),
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/ai/stt/models',
      headers: { 'if-none-match': '"0000000000000000000000000000000000000000000000000000000000000000"' },
    });

    assert.equal(res.statusCode, 200);
    assert.equal(res.json<TinyAsrManifest>().manifestVersion, '2026.12.99');

    await app.close();
  });

  it('uses injected manifest loader and caches result within TTL', async () => {
    let calls = 0;
    const sample = createSampleManifest();
    const app = Fastify({ logger: false });
    await app.register(aiRoutes, {
      prefix: '/api/v1/ai',
      manifestCacheTtlMs: 60_000,
      manifestLoader: async () => {
        calls++;
        return sample;
      },
    });

    const r1 = await app.inject({ method: 'GET', url: '/api/v1/ai/stt/models' });
    const r2 = await app.inject({ method: 'GET', url: '/api/v1/ai/stt/models' });

    assert.equal(r1.statusCode, 200);
    assert.equal(r2.statusCode, 200);
    assert.equal(calls, 1);
    assert.deepEqual(r1.json(), sample);

    await app.close();
  });

  it('falls back cleanly to default catalog when loader throws', async () => {
    process.env.TINYASR_CDN_BASE_URL = 'https://cdn.test.jahat.ir///';
    process.env.TINYASR_ENGINE_VERSION = 'abc1234';

    const app = Fastify({ logger: false });
    await app.register(aiRoutes, {
      prefix: '/api/v1/ai',
      manifestLoader: async () => {
        throw new Error('S3 unreachable');
      },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/ai/stt/models',
    });

    assert.equal(res.statusCode, 200);
    const body = res.json<TinyAsrManifest>();
    assert.equal(body.engineVersion, 'abc1234');
    assert.equal(body.lidModel.url, 'https://cdn.test.jahat.ir/tinyasr/v1/tinylid.bin.gz');
    assert.ok(body.models.some((m) => m.code === 'fa'));
    assert.ok(body.models.some((m) => m.code === 'en'));

    await app.close();
  });

  it('helper computeManifestEtag and ifNoneMatchMatches behave accurately', () => {
    const etag = computeManifestEtag('{"hello":"world"}');
    assert.match(etag, /^"[0-9a-f]{64}"$/);
    assert.equal(ifNoneMatchMatches(etag, etag), true);
    assert.equal(ifNoneMatchMatches(`W/${etag}`, etag), true);
    assert.equal(ifNoneMatchMatches(`"nope", ${etag}`, etag), true);
    assert.equal(ifNoneMatchMatches('"nope"', etag), false);
    assert.equal(ifNoneMatchMatches(undefined, etag), false);
  });

  it('isValidTinyAsrManifest rejects invalid sizeBytes, sha256, URLs, and identifiers', () => {
    const valid = createSampleManifest();
    assert.equal(isValidTinyAsrManifest(valid), true);

    const invalidCases: Array<{ label: string; mutate: (m: TinyAsrManifest) => void }> = [
      { label: 'negative lidModel.sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = -100; } },
      { label: 'float lidModel.sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = 12.5; } },
      { label: 'NaN lidModel.sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = Number.NaN; } },
      { label: 'Infinity lidModel.sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = Number.POSITIVE_INFINITY; } },
      { label: 'negative model.sizeBytes', mutate: (m) => { m.models[0].sizeBytes = -1; } },
      { label: 'float model.sizeBytes', mutate: (m) => { m.models[0].sizeBytes = 35000000.25; } },
      { label: 'NaN model.sizeBytes', mutate: (m) => { m.models[0].sizeBytes = Number.NaN; } },
      { label: 'Infinity model.sizeBytes', mutate: (m) => { m.models[0].sizeBytes = Number.POSITIVE_INFINITY; } },
      { label: 'invalid lidModel.sha256', mutate: (m) => { m.lidModel.sha256 = 'not-a-sha256'; } },
      { label: 'short model.sha256', mutate: (m) => { m.models[0].sha256 = 'a'.repeat(63); } },
      { label: 'javascript: lidModel.url', mutate: (m) => { m.lidModel.url = 'javascript:alert(1)'; } },
      { label: 'javascript: model.url', mutate: (m) => { m.models[0].url = 'javascript:alert(1)'; } },
      { label: 'file: model.url', mutate: (m) => { m.models[0].url = 'file:///etc/passwd'; } },
      { label: 'malformed model.url', mutate: (m) => { m.models[0].url = 'not a url'; } },
      { label: 'traversal packId (../evil)', mutate: (m) => { m.models[0].packId = '../evil'; } },
      { label: 'slash packId (a/b)', mutate: (m) => { m.models[0].packId = 'a/b'; } },
      { label: 'backslash packId (a\\b)', mutate: (m) => { m.models[0].packId = 'a\\b'; } },
      { label: 'double-dot packId (foo..bar)', mutate: (m) => { m.models[0].packId = 'foo..bar'; } },
      { label: 'empty packId', mutate: (m) => { m.models[0].packId = ''; } },
      { label: 'traversal lidModel.id (../evil)', mutate: (m) => { m.lidModel.id = '../evil'; } },
      {
        label: 'invalid optional vadModel',
        mutate: (m) => {
          m.vadModel = { ...m.lidModel, sizeBytes: -5 };
        },
      },
      {
        label: 'invalid optional paraModel',
        mutate: (m) => {
          m.paraModel = { ...m.lidModel, url: 'javascript:void(0)' };
        },
      },
    ];

    for (const tc of invalidCases) {
      const copy = structuredClone(valid);
      tc.mutate(copy);
      assert.equal(isValidTinyAsrManifest(copy), false, `expected rejection for: ${tc.label}`);
    }
  });

  it('falls back to default catalog when loader returns an invalid manifest', async () => {
    const invalidCases: Array<{ label: string; mutate: (m: TinyAsrManifest) => void }> = [
      { label: 'negative sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = -100; } },
      { label: 'float sizeBytes', mutate: (m) => { m.models[0].sizeBytes = 10.5; } },
      { label: 'NaN sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = Number.NaN; } },
      { label: 'Infinity sizeBytes', mutate: (m) => { m.lidModel.sizeBytes = Number.POSITIVE_INFINITY; } },
      { label: 'invalid sha256', mutate: (m) => { m.models[0].sha256 = 'xyz'; } },
      { label: 'javascript: URL', mutate: (m) => { m.models[0].url = 'javascript:alert(1)'; } },
      { label: '../evil packId', mutate: (m) => { m.models[0].packId = '../evil'; } },
    ];

    for (const tc of invalidCases) {
      const invalid = createSampleManifest();
      tc.mutate(invalid);

      const app = Fastify({ logger: false });
      await app.register(aiRoutes, {
        prefix: '/api/v1/ai',
        manifestLoader: async () => invalid,
      });

      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/ai/stt/models',
      });

      assert.equal(res.statusCode, 200, tc.label);
      const body = res.json<TinyAsrManifest>();
      assert.equal(body.manifestVersion, '2026.12.1', `expected default catalog for ${tc.label}`);
      assert.equal(body.lidModel.sizeBytes, 3878012, `expected default lidModel size for ${tc.label}`);
      assert.ok(body.models.some((m) => m.code === 'fa' && m.packId === 'fa'), tc.label);

      await app.close();
    }
  });
});
