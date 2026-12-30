import crypto from 'node:crypto';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getS3Client, getS3Config } from '../../lib/s3.js';

export interface TinyAsrLidModel {
  id: string;
  version: string;
  sizeBytes: number;
  sha256: string;
  url: string;
  compression: 'gzip' | 'none';
}

export interface TinyAsrLanguageModel {
  code: string;
  packId: string;
  nameEn: string;
  nameNative: string;
  script: string;
  isRtl: boolean;
  version: string;
  sizeBytes: number;
  sha256: string;
  url: string;
  compression: 'gzip' | 'none';
  werFleurs?: number;
  cerFleurs?: number;
}

export interface TinyAsrManifest {
  manifestVersion: string;
  engineVersion: string;
  updatedAt: string;
  lidModel: TinyAsrLidModel;
  vadModel?: TinyAsrLidModel;
  paraModel?: TinyAsrLidModel;
  models: TinyAsrLanguageModel[];
}

export type TinyAsrManifestLoader = () => Promise<TinyAsrManifest | null>;

export const DEFAULT_TINYASR_CDN_BASE_URL = 'https://cdn.jahatedu.ir';
export const DEFAULT_TINYASR_MANIFEST_KEY = 'tinyasr/v1/manifest.json';
export const DEFAULT_TINYASR_ENGINE_VERSION = 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84';
export const DEFAULT_MANIFEST_CACHE_TTL_MS = 5 * 60 * 1000;
const PLACEHOLDER_SHA256 = '0'.repeat(64);
const DEFAULT_UPDATED_AT = '2026-12-30T08:00:00Z';

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

export function resolveTinyAsrCdnBaseUrl(): string {
  const configured = process.env.TINYASR_CDN_BASE_URL?.trim();
  if (configured && configured.length > 0) {
    return trimTrailingSlash(configured);
  }
  return DEFAULT_TINYASR_CDN_BASE_URL;
}

export function resolveTinyAsrManifestKey(): string {
  const configured = process.env.TINYASR_MANIFEST_KEY?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_TINYASR_MANIFEST_KEY;
}

export function resolveTinyAsrEngineVersion(): string {
  const configured = process.env.TINYASR_ENGINE_VERSION?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_TINYASR_ENGINE_VERSION;
}

const SAFE_IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

function isSafeIdentifier(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    SAFE_IDENTIFIER_RE.test(value) &&
    !value.includes('..')
  );
}

function isValidSizeBytes(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isValidSha256(value: unknown): value is string {
  return typeof value === 'string' && SHA256_HEX_RE.test(value);
}

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidAuxModel(value: unknown): value is TinyAsrLidModel {
  if (!value || typeof value !== 'object') return false;
  const model = value as Record<string, unknown>;
  return (
    isSafeIdentifier(model.id) &&
    typeof model.version === 'string' &&
    isValidSizeBytes(model.sizeBytes) &&
    isValidSha256(model.sha256) &&
    isValidHttpUrl(model.url) &&
    (model.compression === 'gzip' || model.compression === 'none')
  );
}

export function isValidTinyAsrManifest(value: unknown): value is TinyAsrManifest {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.manifestVersion !== 'string' ||
    typeof candidate.engineVersion !== 'string' ||
    typeof candidate.updatedAt !== 'string' ||
    !isValidAuxModel(candidate.lidModel) ||
    !Array.isArray(candidate.models)
  ) {
    return false;
  }

  if (candidate.vadModel !== undefined && !isValidAuxModel(candidate.vadModel)) {
    return false;
  }
  if (candidate.paraModel !== undefined && !isValidAuxModel(candidate.paraModel)) {
    return false;
  }

  return candidate.models.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const m = item as Record<string, unknown>;
    return (
      typeof m.code === 'string' &&
      isSafeIdentifier(m.packId) &&
      typeof m.nameEn === 'string' &&
      typeof m.nameNative === 'string' &&
      typeof m.script === 'string' &&
      typeof m.isRtl === 'boolean' &&
      typeof m.version === 'string' &&
      isValidSizeBytes(m.sizeBytes) &&
      isValidSha256(m.sha256) &&
      isValidHttpUrl(m.url) &&
      (m.compression === 'gzip' || m.compression === 'none')
    );
  });
}

/**
 * Builds the structured default catalog used when S3 is not configured or the
 * published manifest object has not yet been uploaded via `scripts/sync-tinyasr-models.ts`.
 * Real SHA-256 digests are populated when the S3 manifest is generated/synced.
 * Pack IDs and gzipped sizes come from upstream `dkaraush/tinyasr` at
 * `c2e03f26442ab2e4b9e14c3919a85eede2f86d84` (C API ABI 10).
 */
export function buildDefaultTinyAsrManifest(options?: {
  cdnBaseUrl?: string;
  engineVersion?: string;
  updatedAt?: string;
}): TinyAsrManifest {
  const baseUrl = trimTrailingSlash(options?.cdnBaseUrl || resolveTinyAsrCdnBaseUrl());
  const engineVersion = options?.engineVersion || resolveTinyAsrEngineVersion();
  const updatedAt = options?.updatedAt || DEFAULT_UPDATED_AT;

  const modelUrl = (packId: string) => `${baseUrl}/tinyasr/v1/models/${packId}.tzf.gz`;

  return {
    manifestVersion: '2026.12.1',
    engineVersion,
    updatedAt,
    lidModel: {
      id: 'tinylid',
      version: '1',
      sizeBytes: 3878012,
      sha256: PLACEHOLDER_SHA256,
      url: `${baseUrl}/tinyasr/v1/tinylid.bin.gz`,
      compression: 'gzip',
    },
    vadModel: {
      id: 'silero_vad',
      version: '1',
      sizeBytes: 1936861,
      sha256: PLACEHOLDER_SHA256,
      url: `${baseUrl}/tinyasr/v1/silero_vad.onnx.gz`,
      compression: 'gzip',
    },
    paraModel: {
      id: 'tinypar',
      version: '1',
      sizeBytes: 714848,
      sha256: PLACEHOLDER_SHA256,
      url: `${baseUrl}/tinyasr/v1/tinypar.tpar.gz`,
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
        sizeBytes: 35815700,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('fa'),
        compression: 'gzip',
        werFleurs: 5.5,
        cerFleurs: 1.9,
      },
      {
        code: 'en',
        packId: 'en-ru-uk',
        nameEn: 'English',
        nameNative: 'English',
        script: 'Latin',
        isRtl: false,
        version: '1',
        sizeBytes: 33400935,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('en-ru-uk'),
        compression: 'gzip',
      },
      {
        code: 'ar',
        packId: 'ar',
        nameEn: 'Arabic',
        nameNative: 'العربية',
        script: 'Arabic',
        isRtl: true,
        version: '1',
        sizeBytes: 31288207,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('ar'),
        compression: 'gzip',
      },
      {
        code: 'tr',
        packId: 'tr-az',
        nameEn: 'Turkish',
        nameNative: 'Türkçe',
        script: 'Latin',
        isRtl: false,
        version: '1',
        sizeBytes: 31313514,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('tr-az'),
        compression: 'gzip',
      },
      {
        code: 'fr',
        packId: 'fr-de',
        nameEn: 'French',
        nameNative: 'Français',
        script: 'Latin',
        isRtl: false,
        version: '1',
        sizeBytes: 32274593,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('fr-de'),
        compression: 'gzip',
      },
      {
        code: 'de',
        packId: 'fr-de',
        nameEn: 'German',
        nameNative: 'Deutsch',
        script: 'Latin',
        isRtl: false,
        version: '1',
        sizeBytes: 32274593,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('fr-de'),
        compression: 'gzip',
      },
      {
        code: 'es',
        packId: 'en-es-it-pt',
        nameEn: 'Spanish',
        nameNative: 'Español',
        script: 'Latin',
        isRtl: false,
        version: '1',
        sizeBytes: 32201841,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('en-es-it-pt'),
        compression: 'gzip',
      },
      {
        code: 'ru',
        packId: 'en-ru-uk',
        nameEn: 'Russian',
        nameNative: 'Русский',
        script: 'Cyrillic',
        isRtl: false,
        version: '1',
        sizeBytes: 33400935,
        sha256: PLACEHOLDER_SHA256,
        url: modelUrl('en-ru-uk'),
        compression: 'gzip',
      },
    ],
  };
}

export async function fetchTinyAsrManifestFromS3(
  manifestKey?: string
): Promise<TinyAsrManifest | null> {
  try {
    const config = await getS3Config();
    if (!config.accessKeyId || !config.secretAccessKey || !config.bucketName) {
      return null;
    }

    const { client } = await getS3Client(config);
    const key = manifestKey || resolveTinyAsrManifestKey();
    const result = await client.send(
      new GetObjectCommand({
        Bucket: config.bucketName,
        Key: key,
      })
    );

    if (!result.Body) {
      return null;
    }

    const raw = await result.Body.transformToString('utf-8');
    const parsed: unknown = JSON.parse(raw);
    if (!isValidTinyAsrManifest(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function computeManifestEtag(serializedJson: string): string {
  const hash = crypto.createHash('sha256').update(serializedJson, 'utf8').digest('hex');
  return `"${hash}"`;
}

function normalizeEtagToken(tag: string): string {
  const trimmed = tag.trim();
  if (trimmed.startsWith('W/') || trimmed.startsWith('w/')) {
    return trimmed.slice(2).trim();
  }
  return trimmed;
}

export function ifNoneMatchMatches(
  header: string | string[] | undefined,
  etag: string
): boolean {
  if (!header) return false;
  const raw = Array.isArray(header) ? header.join(',') : header;
  const target = normalizeEtagToken(etag);

  for (const part of raw.split(',')) {
    const token = part.trim();
    if (!token) continue;
    if (token === '*') return true;
    if (normalizeEtagToken(token) === target) {
      return true;
    }
  }
  return false;
}

interface ManifestCacheEntry {
  manifest: TinyAsrManifest;
  serialized: string;
  etag: string;
  expiresAt: number;
}

export interface TinyAsrManifestService {
  getManifest: (options?: { bypassCache?: boolean }) => Promise<{
    manifest: TinyAsrManifest;
    serialized: string;
    etag: string;
  }>;
  clearCache: () => void;
}

export function createTinyAsrManifestService(options?: {
  loader?: TinyAsrManifestLoader;
  cacheTtlMs?: number;
}): TinyAsrManifestService {
  const loader: TinyAsrManifestLoader = options?.loader ?? fetchTinyAsrManifestFromS3;
  const cacheTtlMs = options?.cacheTtlMs ?? DEFAULT_MANIFEST_CACHE_TTL_MS;
  let cache: ManifestCacheEntry | null = null;

  return {
    async getManifest(callOptions) {
      const now = Date.now();
      if (!callOptions?.bypassCache && cache && cache.expiresAt > now) {
        return {
          manifest: cache.manifest,
          serialized: cache.serialized,
          etag: cache.etag,
        };
      }

      let loaded: TinyAsrManifest | null = null;
      try {
        loaded = await loader();
      } catch {
        loaded = null;
      }

      const manifest =
        loaded && isValidTinyAsrManifest(loaded) ? loaded : buildDefaultTinyAsrManifest();
      const serialized = JSON.stringify(manifest);
      const etag = computeManifestEtag(serialized);

      cache = {
        manifest,
        serialized,
        etag,
        expiresAt: now + cacheTtlMs,
      };

      return { manifest, serialized, etag };
    },

    clearCache() {
      cache = null;
    },
  };
}
