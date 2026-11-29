import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawn, execFileSync } from 'node:child_process';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { prisma } from '../../database/index.js';
import { uploadBackupFileToS3, headBackupObject } from '../../lib/s3.js';
import { BackupStreamProgressEvent, BackupType } from './backups.dto.js';

export interface PhysicalBackupJobPayload {
  jobId: string;
  type: BackupType;
  tablesIncluded: string[];
  excludedTables?: string[];
  excludeVectorIndexes?: boolean;
  compressionLevel?: number;
  createdBy?: string;
  note?: string;
  label?: string;
}

export type ProgressCallback = (event: BackupStreamProgressEvent) => void;

const UNSUPPORTED_LIBPQ_PARAMS = new Set([
  'schema',
  'connection_limit',
  'pool_timeout',
  'pgbouncer',
  'statement_cache_size',
]);

export function sanitizePostgresUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  for (const key of Array.from(parsed.searchParams.keys())) {
    if (UNSUPPORTED_LIBPQ_PARAMS.has(key)) {
      parsed.searchParams.delete(key);
    }
  }
  return parsed.toString();
}

function hasHostPgDump(): string | null {
  const explicit = process.env.PG_DUMP_BIN;
  if (explicit && fs.existsSync(explicit)) {
    return explicit;
  }
  try {
    execFileSync('pg_dump', ['--version'], { stdio: 'ignore', timeout: 3000 });
    return 'pg_dump';
  } catch {
    return null;
  }
}

export function buildPgConnectionEnv(
  sanitizedUrl: string,
  baseEnv: NodeJS.ProcessEnv = process.env,
  overrides?: { host?: string; port?: string }
): { env: NodeJS.ProcessEnv; sslMode?: string } {
  const parsed = new URL(sanitizedUrl);
  const pgHost = overrides?.host ?? (parsed.hostname || '127.0.0.1');
  const pgPort = overrides?.port ?? (parsed.port || '5432');
  const pgUser = decodeURIComponent(parsed.username || 'postgres');
  const pgDatabase = decodeURIComponent(parsed.pathname.replace(/^\/+/, '') || 'jahat');
  const pgPassword = decodeURIComponent(parsed.password || '');
  const sslMode = parsed.searchParams.get('sslmode') || undefined;

  const env: NodeJS.ProcessEnv = {
    ...baseEnv,
    PGHOST: pgHost,
    PGPORT: pgPort,
    PGUSER: pgUser,
    PGDATABASE: pgDatabase,
    PGPASSWORD: pgPassword,
  };

  if (sslMode) {
    env.PGSSLMODE = sslMode;
  }

  return { env, sslMode };
}

export function resolvePgDumpSpawn(
  sanitizedUrl: string,
  extraArgs: string[],
  options?: {
    hostBin?: string | null;
    dockerContainer?: string | null;
  }
): { cmd: string; args: string[]; env: NodeJS.ProcessEnv } {
  const hostBin = options?.hostBin !== undefined ? options.hostBin : hasHostPgDump();
  if (hostBin) {
    const { env } = buildPgConnectionEnv(sanitizedUrl);
    return {
      cmd: hostBin,
      args: [...extraArgs],
      env,
    };
  }

  // Development fallback when pg_dump is not installed on the host OS (e.g., Windows)
  // and PostgreSQL is running inside a local Docker container.
  const parsed = new URL(sanitizedUrl);
  const isLocalHost =
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === 'localhost' ||
    parsed.hostname === '::1';

  const containerName =
    options?.dockerContainer !== undefined
      ? options.dockerContainer
      : process.env.PG_DUMP_DOCKER_CONTAINER ||
        (process.env.NODE_ENV !== 'production' && isLocalHost ? 'jahat-postgres' : '');

  if (containerName) {
    try {
      if (options?.dockerContainer === undefined) {
        execFileSync('docker', ['exec', containerName, 'which', 'pg_dump'], {
          stdio: 'ignore',
          timeout: 4000,
        });
      }
      const { env, sslMode } = buildPgConnectionEnv(sanitizedUrl, process.env, {
        host: '127.0.0.1',
        port: '5432',
      });
      const dockerArgs = [
        'exec',
        '-i',
        '-e',
        'PGHOST',
        '-e',
        'PGPORT',
        '-e',
        'PGUSER',
        '-e',
        'PGDATABASE',
        '-e',
        'PGPASSWORD',
      ];
      if (sslMode) {
        dockerArgs.push('-e', 'PGSSLMODE');
      }
      dockerArgs.push(containerName, 'pg_dump', ...extraArgs);
      return {
        cmd: 'docker',
        args: dockerArgs,
        env,
      };
    } catch {
      // Container not available
    }
  }

  throw new Error(
    'pg_dump binary not found on host; install postgresql16-client in the runtime image'
  );
}

async function queryCurrentWalLsn(): Promise<string> {
  try {
    const res = await prisma.$queryRaw<Array<{ lsn: string }>>`
      SELECT pg_current_wal_lsn()::text AS lsn;
    `;
    return res?.[0]?.lsn || '0/0';
  } catch {
    return '0/0';
  }
}

async function resolveValidTableNames(
  requested: string[]
): Promise<{ valid: string[]; invalid: string[] }> {
  const rows = await prisma.$queryRaw<Array<{ relname: string }>>`
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r';
  `;

  const exactMap = new Map<string, string>();
  const lowerMap = new Map<string, string>();
  for (const r of rows) {
    exactMap.set(r.relname, r.relname);
    lowerMap.set(r.relname.toLowerCase(), r.relname);
  }

  const valid: string[] = [];
  const invalid: string[] = [];

  for (const raw of requested) {
    const clean = raw.trim();
    if (!clean || clean === '*') continue;
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(clean)) {
      invalid.push(clean);
      continue;
    }
    const matched = exactMap.get(clean) ?? lowerMap.get(clean.toLowerCase());
    if (matched) {
      if (!valid.includes(matched)) valid.push(matched);
    } else {
      invalid.push(clean);
    }
  }

  return { valid, invalid };
}

export async function executePhysicalBackup(
  payload: PhysicalBackupJobPayload,
  onProgress: ProgressCallback,
  abortSignal?: AbortSignal,
  options?: {
    spawnFn?: typeof spawn;
    resolveSpawnFn?: typeof resolvePgDumpSpawn;
    abortKillTimeoutMs?: number;
  }
): Promise<void> {
  const { jobId, type, tablesIncluded, excludedTables = [] } = payload;
  const typeLower = type.toLowerCase();
  const s3Key = `backups/prod/${typeLower}/${jobId}.sql.gz`;
  const tempFile = path.join(os.tmpdir(), `jahat-backup-${jobId}.sql.gz`);
  const logs: string[] = [];
  const spawnImpl = options?.spawnFn ?? spawn;
  const resolveSpawnImpl = options?.resolveSpawnFn ?? resolvePgDumpSpawn;
  const abortKillTimeoutMs = options?.abortKillTimeoutMs ?? 5000;

  const recordLog = (line: string) => {
    const ts = new Date().toISOString().slice(11, 19);
    logs.push(`[${ts}] ${line}`);
  };

  const emit = async (
    step: string,
    progress: number,
    message: string,
    status: 'RUNNING' | 'COMPLETED' | 'FAILED'
  ) => {
    const event: BackupStreamProgressEvent = {
      jobId,
      step,
      progress,
      status,
      message,
      timestamp: new Date().toISOString(),
    };
    onProgress(event);
    try {
      await prisma.backupJob.updateMany({
        where: {
          id: jobId,
          status: { in: ['PENDING', 'RUNNING'] },
        },
        data: {
          status,
          progress,
          executionLogSummary: logs.slice(-30),
        },
      });
    } catch {
      // Non-fatal if DB row update temporarily fails mid-stream
    }
  };

  try {
    if (abortSignal?.aborted) {
      throw new Error('عملیات پشتیبان‌گیری پیش از شروع لغو شد.');
    }

    const rawDbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
    if (!rawDbUrl) {
      throw new Error('DATABASE_URL environment variable is not configured');
    }
    const sanitizedUrl = sanitizePostgresUrl(rawDbUrl);

    recordLog(`INFO  Starting physical PostgreSQL backup job ${jobId} (${type})`);
    await emit('PREFLIGHT_VERIFICATION', 10, 'بررسی پیش‌پرواز اتصال پایگاه‌داده و اعتبارسنجی جداول', 'RUNNING');

    const pgDumpArgs: string[] = [
      '--format=plain',
      '--no-owner',
      '--no-privileges',
      '--clean',
      '--if-exists',
      '--encoding=UTF8',
    ];

    const isSelective =
      tablesIncluded.length > 0 && !tablesIncluded.includes('*');

    if (isSelective) {
      const { valid, invalid } = await resolveValidTableNames(tablesIncluded);
      if (valid.length === 0) {
        throw new Error(
          `هیچ جدول معتبری در پایگاه‌داده یافت نشد: ${invalid.join(', ')}`
        );
      }
      for (const tbl of valid) {
        pgDumpArgs.push(`--table=public."${tbl}"`);
      }
      recordLog(
        `INFO  Selective scope: ${valid.length} table(s) [${valid.join(', ')}]`
      );
    } else {
      recordLog('INFO  Full database scope (all public & extension schemas)');
    }

    if (excludedTables.length > 0) {
      const { valid: validExcludes } = await resolveValidTableNames(excludedTables);
      for (const tbl of validExcludes) {
        pgDumpArgs.push(`--exclude-table=public."${tbl}"`);
      }
    }

    const walStartLsn = await queryCurrentWalLsn();
    await prisma.backupJob.updateMany({
      where: { id: jobId, status: { in: ['PENDING', 'RUNNING'] } },
      data: {
        status: 'RUNNING',
        walStartLsn,
        s3Key,
        progress: 20,
      },
    });

    recordLog(`INFO  Captured start WAL LSN: ${walStartLsn}`);
    await emit('PG_DUMP_STARTING', 25, `شروع استخراج فیزیکی پایگاه‌داده (WAL LSN: ${walStartLsn})`, 'RUNNING');

    if (abortSignal?.aborted) {
      throw new Error('عملیات پشتیبان‌گیری توسط کاربر متوقف شد.');
    }

    const spawnSpec = resolveSpawnImpl(sanitizedUrl, pgDumpArgs);
    const gzipLevel = Math.min(9, Math.max(1, payload.compressionLevel || 6));

    let rawBytes = 0;
    let compressedBytes = 0;
    const sha256Hash = crypto.createHash('sha256');

    const child = spawnImpl(spawnSpec.cmd, spawnSpec.args, {
      env: spawnSpec.env,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderrOutput = '';
    child.stderr.on('data', (chunk: Buffer) => {
      stderrOutput += chunk.toString('utf8');
      if (stderrOutput.length > 16384) {
        stderrOutput = stderrOutput.slice(-16384);
      }
    });

    let childExited = false;
    let sigkillTimer: ReturnType<typeof setTimeout> | null = null;
    const clearSigkillTimer = () => {
      if (sigkillTimer) {
        clearTimeout(sigkillTimer);
        sigkillTimer = null;
      }
    };

    const onAbort = () => {
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      if (!childExited) {
        clearSigkillTimer();
        sigkillTimer = setTimeout(() => {
          if (!childExited) {
            try {
              child.kill('SIGKILL');
            } catch {
              // ignore if already exited
            }
          }
        }, abortKillTimeoutMs);
        sigkillTimer.unref?.();
      }
    };
    abortSignal?.addEventListener('abort', onAbort, { once: true });

    let lastProgressEmitAt = 0;
    const rawCounter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        rawBytes += chunk.length;
        const now = Date.now();
        if (now - lastProgressEmitAt > 1200) {
          lastProgressEmitAt = now;
          const mb = (rawBytes / (1024 * 1024)).toFixed(2);
          void emit(
            'PG_DUMP_STREAMING',
            50,
            `در حال استخراج و فشرده‌سازی داده‌ها (${mb} MB پردازش شد)...`,
            'RUNNING'
          );
        }
        callback(null, chunk);
      },
    });

    const compressedCounterAndHasher = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        compressedBytes += chunk.length;
        sha256Hash.update(chunk);
        callback(null, chunk);
      },
    });

    const gzipStream = zlib.createGzip({ level: gzipLevel });
    const fileWriteStream = fs.createWriteStream(tempFile);

    const exitPromise = new Promise<void>((resolve, reject) => {
      child.on('exit', () => {
        childExited = true;
        clearSigkillTimer();
      });
      child.on('error', (err) => {
        childExited = true;
        clearSigkillTimer();
        reject(err);
      });
      child.on('close', (code, signal) => {
        childExited = true;
        clearSigkillTimer();
        if (abortSignal?.aborted) {
          reject(new Error('عملیات پشتیبان‌گیری توسط کاربر متوقف شد.'));
          return;
        }
        if (code !== 0) {
          reject(
            new Error(
              `pg_dump exited with code ${code ?? signal}: ${stderrOutput.trim() || 'Unknown error'}`
            )
          );
          return;
        }
        resolve();
      });
    });

    try {
      await Promise.all([
        pipeline(
          child.stdout,
          rawCounter,
          gzipStream,
          compressedCounterAndHasher,
          fileWriteStream
        ),
        exitPromise,
      ]);
    } finally {
      abortSignal?.removeEventListener('abort', onAbort);
      clearSigkillTimer();
    }

    if (rawBytes === 0 || compressedBytes === 0) {
      throw new Error('pg_dump produced an empty archive');
    }

    const checksumHex = sha256Hash.digest('hex');
    const checksum = `sha256:${checksumHex}`;
    const compressionRatio = parseFloat(
      Math.max(1, rawBytes / Math.max(1, compressedBytes)).toFixed(2)
    );

    recordLog(
      `INFO  pg_dump + gzip(level=${gzipLevel}) complete: raw=${rawBytes} B, compressed=${compressedBytes} B (${compressionRatio}x)`
    );
    recordLog(`INFO  Computed SHA-256: ${checksum}`);

    await emit(
      'S3_UPLOADING',
      82,
      `آپلود فایل فشرده (${(compressedBytes / 1024).toFixed(1)} KB) به مخزن S3/MinIO...`,
      'RUNNING'
    );

    await uploadBackupFileToS3(
      s3Key,
      tempFile,
      'application/gzip',
      {
        'backup-job-id': jobId,
        'backup-type': type,
        'sha256-checksum': checksumHex,
      },
      (uploaded, total) => {
        if (total > 0 && uploaded < total) {
          const pct = 82 + Math.floor((uploaded / total) * 13);
          void emit('S3_UPLOADING', pct, 'در حال آپلود پارت‌های آرشیو به S3...', 'RUNNING');
        }
      }
    );

    const head = await headBackupObject(s3Key);
    if (!head.exists) {
      throw new Error(`Uploaded backup object missing in S3 at ${s3Key}`);
    }

    const walStopLsn = await queryCurrentWalLsn();
    const completedAt = new Date();

    recordLog(`INFO  Uploaded & verified S3 object: ${s3Key} (${head.contentLength ?? compressedBytes} B)`);
    recordLog(`SUCSS Backup completed. Stop WAL LSN: ${walStopLsn}`);

    const completedResult = await prisma.backupJob.updateMany({
      where: { id: jobId, status: { in: ['PENDING', 'RUNNING'] } },
      data: {
        status: 'COMPLETED',
        completedAt,
        sizeBytes: BigInt(rawBytes),
        compressedBytes: BigInt(compressedBytes),
        compressionRatio,
        walStartLsn,
        walStopLsn,
        s3Key,
        checksum,
        progress: 100,
        error: null,
        executionLogSummary: logs,
      },
    });

    if (completedResult?.count !== 0) {
      await emit(
        'COMPLETED',
        100,
        `پشتیبان‌گیری فیزیکی با موفقیت تکمیل شد و در ${s3Key} ذخیره گردید.`,
        'COMPLETED'
      );
    }
  } catch (err: any) {
    const message = err?.message || 'Unknown physical backup error';
    recordLog(`ERROR ${message}`);
    try {
      await prisma.backupJob.updateMany({
        where: { id: jobId, status: { in: ['PENDING', 'RUNNING'] } },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          error: message,
          executionLogSummary: logs,
        },
      });
    } catch {
      // ignore DB update error on failure path
    }
    await emit('FAILED', 0, `خطا در پشتیبان‌گیری: ${message}`, 'FAILED');
  } finally {
    await fs.promises.unlink(tempFile).catch(() => {});
  }
}
