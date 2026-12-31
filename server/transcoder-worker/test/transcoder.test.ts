import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ALL_PROFILES,
  cleanupOrphanedTempDirs,
  generateAes128Key,
  getContentTypeAndCache,
  getKeyFromUrl,
  getPublicUrl,
  getTranscodeBaseDir,
  resolveMediaKeyOrigin,
} from '../src/index.js';

const ENV_KEYS = [
  'MEDIA_KEY_BASE_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'VERCEL_URL',
  'NEXT_PUBLIC_APP_URL',
  'NEXT_PUBLIC_BASE_URL',
  'NEXTAUTH_URL',
  'S3_PUBLIC_URL',
  'NEXT_PUBLIC_S3_PUBLIC_URL',
  'TRANSCODE_TEMP_DIR',
] as const;

describe('Transcoder Worker Helpers & Temp Cleanup', () => {
  const savedEnv = new Map<string, string | undefined>();
  let tempRoot: string | null = null;

  beforeEach(() => {
    savedEnv.clear();
    for (const key of ENV_KEYS) {
      savedEnv.set(key, process.env[key]);
      delete process.env[key];
    }
  });

  afterEach(() => {
    mock.restoreAll();
    for (const key of ENV_KEYS) {
      const prev = savedEnv.get(key);
      if (prev === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = prev;
      }
    }
    if (tempRoot && fs.existsSync(tempRoot)) {
      fs.rmSync(tempRoot, { recursive: true, force: true });
      tempRoot = null;
    }
  });

  it('generateAes128Key produces distinct 16-byte Buffers', () => {
    const k1 = generateAes128Key();
    const k2 = generateAes128Key();
    assert.ok(Buffer.isBuffer(k1));
    assert.equal(k1.length, 16);
    assert.equal(k2.length, 16);
    assert.notEqual(k1.toString('hex'), k2.toString('hex'));
  });

  it('getKeyFromUrl strips /api/media/, full URLs with percent-encoding, and leading slashes', () => {
    assert.equal(
      getKeyFromUrl('https://cdn.jahatedu.ir/api/media/videos/lesson%201.mp4'),
      'videos/lesson%201.mp4'
    );
    assert.equal(
      getKeyFromUrl('/api/media/hls/asset-1/master.m3u8'),
      'hls/asset-1/master.m3u8'
    );
    assert.equal(
      getKeyFromUrl('https://bucket.s3.amazonaws.com/raw/my%20video.mp4'),
      'raw/my video.mp4'
    );
    assert.equal(getKeyFromUrl('/raw/clip.mp4'), 'raw/clip.mp4');
    assert.equal(getKeyFromUrl('raw/clip.mp4'), 'raw/clip.mp4');
  });

  it('getPublicUrl respects S3_PUBLIC_URL and falls back to /api/media/<key>', () => {
    assert.equal(getPublicUrl('hls/a1/master.m3u8'), '/api/media/hls/a1/master.m3u8');

    process.env.S3_PUBLIC_URL = 'https://media.jahatedu.ir/';
    assert.equal(
      getPublicUrl('hls/a1/master.m3u8'),
      'https://media.jahatedu.ir/api/media/hls/a1/master.m3u8'
    );

    delete process.env.S3_PUBLIC_URL;
    process.env.NEXT_PUBLIC_S3_PUBLIC_URL = 'https://cdn2.jahatedu.ir';
    assert.equal(
      getPublicUrl('hls/a1/thumb.jpg'),
      'https://cdn2.jahatedu.ir/api/media/hls/a1/thumb.jpg'
    );
  });

  it('resolveMediaKeyOrigin honors MEDIA_KEY_BASE_URL, skips localhost/127.0.0.1, and falls back to https://jahatedu.ir', () => {
    assert.equal(resolveMediaKeyOrigin(), 'https://jahatedu.ir');

    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
    process.env.NEXTAUTH_URL = 'http://127.0.0.1:3000';
    assert.equal(resolveMediaKeyOrigin(), 'https://jahatedu.ir');

    process.env.NEXT_PUBLIC_APP_URL = 'https://app.jahatedu.ir/';
    assert.equal(resolveMediaKeyOrigin(), 'https://app.jahatedu.ir');

    process.env.VERCEL_URL = 'jahat-preview.vercel.app';
    assert.equal(resolveMediaKeyOrigin(), 'https://jahat-preview.vercel.app');

    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'jahatedu.ir';
    assert.equal(resolveMediaKeyOrigin(), 'https://jahatedu.ir');

    process.env.MEDIA_KEY_BASE_URL = 'https://keys.jahatedu.ir///';
    assert.equal(resolveMediaKeyOrigin(), 'https://keys.jahatedu.ir');
  });

  it('getContentTypeAndCache returns exact Content-Type and Cache-Control headers', () => {
    const m3u8 = getContentTypeAndCache('master.m3u8');
    assert.equal(m3u8.contentType, 'application/vnd.apple.mpegurl');
    assert.ok(m3u8.cacheControl.includes('max-age=10'));

    const ts = getContentTypeAndCache('segment_001.ts');
    assert.equal(ts.contentType, 'video/MP2T');
    assert.ok(ts.cacheControl.includes('immutable'));

    const jpg = getContentTypeAndCache('thumbnail.jpg');
    assert.equal(jpg.contentType, 'image/jpeg');
    assert.ok(jpg.cacheControl.includes('max-age=86400'));

    const png = getContentTypeAndCache('poster.png');
    assert.equal(png.contentType, 'image/png');
    assert.ok(png.cacheControl.includes('max-age=86400'));

    const bin = getContentTypeAndCache('data.bin');
    assert.equal(bin.contentType, 'application/octet-stream');
    assert.ok(bin.cacheControl.includes('immutable'));
  });

  it('ALL_PROFILES defines 1080p, 720p, 480p, and 360p stream profiles with valid dimensions and bitrates', () => {
    assert.deepEqual(Object.keys(ALL_PROFILES), ['1080p', '720p', '480p', '360p']);
    assert.equal(ALL_PROFILES['1080p'].width, 1920);
    assert.equal(ALL_PROFILES['1080p'].height, 1080);
    assert.equal(ALL_PROFILES['720p'].width, 1280);
    assert.equal(ALL_PROFILES['720p'].height, 720);
    assert.equal(ALL_PROFILES['480p'].width, 854);
    assert.equal(ALL_PROFILES['480p'].height, 480);
    assert.equal(ALL_PROFILES['360p'].width, 640);
    assert.equal(ALL_PROFILES['360p'].height, 360);

    for (const profile of Object.values(ALL_PROFILES)) {
      assert.match(profile.bitrate, /^\d+k$/);
      assert.match(profile.audioBitrate, /^\d+k$/);
    }
  });

  it('getTranscodeBaseDir & cleanupOrphanedTempDirs clean stale jahat-transcode-* folders while preserving fresh ones', () => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jahat-worker-test-'));
    process.env.TRANSCODE_TEMP_DIR = tempRoot;

    assert.equal(getTranscodeBaseDir(), path.resolve(tempRoot));

    const staleDir = path.join(tempRoot, 'jahat-transcode-stale-1');
    const freshDir = path.join(tempRoot, 'jahat-transcode-fresh-2');
    const unrelatedDir = path.join(tempRoot, 'other-folder');

    fs.mkdirSync(staleDir, { recursive: true });
    fs.mkdirSync(freshDir, { recursive: true });
    fs.mkdirSync(unrelatedDir, { recursive: true });

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    fs.utimesSync(staleDir, twoHoursAgo, twoHoursAgo);

    cleanupOrphanedTempDirs(60 * 60 * 1000);

    assert.equal(fs.existsSync(staleDir), false);
    assert.equal(fs.existsSync(freshDir), true);
    assert.equal(fs.existsSync(unrelatedDir), true);
  });
});
