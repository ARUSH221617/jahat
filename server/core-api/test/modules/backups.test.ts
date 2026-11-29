import { describe, it, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import Fastify from 'fastify';
import { S3Client } from '@aws-sdk/client-s3';
import { prisma } from '../../src/database/index.js';
import { uploadBackupFileToS3 } from '../../src/lib/s3.js';
import {
  buildPgConnectionEnv,
  executePhysicalBackup,
  resolvePgDumpSpawn,
  sanitizePostgresUrl,
} from '../../src/modules/backups/backups.executor.js';
import { abortRunningBackupJob } from '../../src/modules/backups/backups.queue.js';
import { BackupHttpError, BackupsService } from '../../src/modules/backups/backups.service.js';
import { backupsRoutes } from '../../src/modules/backups/backups.routes.js';

const globalForQueue = globalThis as unknown as {
  backupQueue?: unknown;
  activeAbortControllers?: Map<string, AbortController>;
};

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
    const restore = activeRestorers.pop();
    restore?.();
  }
  mock.restoreAll();
}

describe('Backups Executor (R2 & R3)', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalDirectUrl = process.env.DIRECT_URL;
  const originalS3AccessKey = process.env.S3_ACCESS_KEY_ID;
  const originalS3SecretKey = process.env.S3_SECRET_ACCESS_KEY;
  const originalS3Bucket = process.env.S3_BUCKET_NAME;

  afterEach(() => {
    restoreStubs();
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;

    if (originalDirectUrl === undefined) delete process.env.DIRECT_URL;
    else process.env.DIRECT_URL = originalDirectUrl;

    if (originalS3AccessKey === undefined) delete process.env.S3_ACCESS_KEY_ID;
    else process.env.S3_ACCESS_KEY_ID = originalS3AccessKey;

    if (originalS3SecretKey === undefined) delete process.env.S3_SECRET_ACCESS_KEY;
    else process.env.S3_SECRET_ACCESS_KEY = originalS3SecretKey;

    if (originalS3Bucket === undefined) delete process.env.S3_BUCKET_NAME;
    else process.env.S3_BUCKET_NAME = originalS3Bucket;
  });

  it('sanitizePostgresUrl strips unsupported Prisma params while keeping sslmode', () => {
    const raw =
      'postgresql://jahat_user:s3cr3t%21@db.internal:5433/jahat_prod?schema=public&connection_limit=10&pgbouncer=true&sslmode=require';
    const sanitized = sanitizePostgresUrl(raw);
    const parsed = new URL(sanitized);

    assert.equal(parsed.searchParams.has('schema'), false);
    assert.equal(parsed.searchParams.has('connection_limit'), false);
    assert.equal(parsed.searchParams.has('pgbouncer'), false);
    assert.equal(parsed.searchParams.get('sslmode'), 'require');
  });

  it('buildPgConnectionEnv & resolvePgDumpSpawn pass credentials via env vars and never in CLI args', () => {
    const url =
      'postgresql://backup_role:p%40ss%3Dword@pg.jahatedu.ir:5434/jahat_main?sslmode=verify-full';

    const { env, sslMode } = buildPgConnectionEnv(url);
    assert.equal(env.PGHOST, 'pg.jahatedu.ir');
    assert.equal(env.PGPORT, '5434');
    assert.equal(env.PGUSER, 'backup_role');
    assert.equal(env.PGDATABASE, 'jahat_main');
    assert.equal(env.PGPASSWORD, 'p@ss=word');
    assert.equal(env.PGSSLMODE, 'verify-full');
    assert.equal(sslMode, 'verify-full');

    const hostSpec = resolvePgDumpSpawn(url, ['--format=plain'], { hostBin: '/usr/bin/pg_dump' });
    assert.equal(hostSpec.cmd, '/usr/bin/pg_dump');
    assert.deepEqual(hostSpec.args, ['--format=plain']);
    assert.equal(
      hostSpec.args.some((a) => a.includes('--dbname=') || a.includes('p@ss') || a.includes('PGPASSWORD=')),
      false
    );
    assert.equal(hostSpec.env.PGPASSWORD, 'p@ss=word');
    assert.equal(hostSpec.env.PGHOST, 'pg.jahatedu.ir');
    assert.equal(hostSpec.env.PGSSLMODE, 'verify-full');

    const dockerSpec = resolvePgDumpSpawn(url, ['--format=plain'], {
      hostBin: null,
      dockerContainer: 'jahat-postgres',
    });
    assert.equal(dockerSpec.cmd, 'docker');
    assert.deepEqual(dockerSpec.args, [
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
      '-e',
      'PGSSLMODE',
      'jahat-postgres',
      'pg_dump',
      '--format=plain',
    ]);
    assert.equal(
      dockerSpec.args.some((a) => a.includes('=') && !a.startsWith('--format=')),
      false
    );
    assert.equal(dockerSpec.env.PGHOST, '127.0.0.1');
    assert.equal(dockerSpec.env.PGPORT, '5432');
    assert.equal(dockerSpec.env.PGUSER, 'backup_role');
    assert.equal(dockerSpec.env.PGDATABASE, 'jahat_main');
    assert.equal(dockerSpec.env.PGPASSWORD, 'p@ss=word');
    assert.equal(dockerSpec.env.PGSSLMODE, 'verify-full');
  });

  it('escalates abort from SIGTERM to SIGKILL when child ignores SIGTERM', async () => {
    process.env.DATABASE_URL = 'postgresql://postgres:secret@127.0.0.1:5432/jahat';
    stubMethod(prisma, '$queryRaw', async () => [{ lsn: '0/1234' }]);
    stubMethod(prisma.backupJob, 'updateMany', async () => ({ count: 1 }));

    const controller = new AbortController();
    const killSignals: Array<string | number | undefined> = [];

    const fakeSpawn = (() => {
      const child = new EventEmitter() as any;
      child.stdout = new PassThrough();
      child.stderr = new PassThrough();
      child.killed = false;
      child.exitCode = null;
      child.signalCode = null;
      child.kill = (sig?: NodeJS.Signals | number) => {
        killSignals.push(sig);
        child.killed = true;
        if (sig === 'SIGKILL') {
          child.signalCode = 'SIGKILL';
          child.stdout.end();
          child.stderr.end();
          queueMicrotask(() => {
            child.emit('exit', null, 'SIGKILL');
            child.emit('close', null, 'SIGKILL');
          });
        }
        return true;
      };

      queueMicrotask(() => {
        child.stdout.write('-- partial dump --');
        controller.abort();
      });

      return child;
    }) as any;

    const sigkillJobId = `bkp-sigkill-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const events: string[] = [];
    await executePhysicalBackup(
      {
        jobId: sigkillJobId,
        type: 'FULL',
        tablesIncluded: ['*'],
      },
      (evt) => {
        events.push(`${evt.step}:${evt.status}`);
      },
      controller.signal,
      {
        spawnFn: fakeSpawn,
        resolveSpawnFn: () => ({
          cmd: 'pg_dump',
          args: ['--format=plain'],
          env: process.env,
        }),
        abortKillTimeoutMs: 40,
      }
    );

    assert.deepEqual(killSignals, ['SIGTERM', 'SIGKILL']);
    assert.equal(events.some((e) => e.startsWith('FAILED:FAILED')), true);
  });

  it('guards emit() DB updates with updateMany and status in [PENDING, RUNNING]', async () => {
    process.env.DATABASE_URL = 'postgresql://postgres:secret@127.0.0.1:5432/jahat';
    process.env.S3_ACCESS_KEY_ID = 'minioadmin';
    process.env.S3_SECRET_ACCESS_KEY = 'minioadmin';
    process.env.S3_BUCKET_NAME = 'jahat-backups-test';

    stubMethod(prisma, '$queryRaw', async () => [{ lsn: '0/ABCD' }]);
    stubMethod(prisma.setting, 'findMany', async () => []);

    const updateCalls: unknown[] = [];
    stubMethod(prisma.backupJob, 'update', async (args: unknown) => {
      updateCalls.push(args);
      return {};
    });

    const updateManyCalls: Array<{ where: any; data: any }> = [];
    stubMethod(prisma.backupJob, 'updateMany', async (args: { where: any; data: any }) => {
      updateManyCalls.push(args);
      // Simulate stopBackupJob marking the job FAILED before completion write
      if (args.data?.status === 'COMPLETED') {
        return { count: 0 };
      }
      return { count: 1 };
    });

    mock.method(S3Client.prototype, 'send', async (command: any) => {
      const name = command?.constructor?.name;
      if (name === 'HeadBucketCommand') return {};
      if (name === 'PutObjectCommand') {
        const body = command?.input?.Body;
        if (body && typeof body[Symbol.asyncIterator] === 'function') {
          for await (const _chunk of body) {
            // Drain stream so ReadStream reaches EOF and closes cleanly
          }
        }
        return { ETag: '"etag-1"' };
      }
      if (name === 'HeadObjectCommand') {
        return { ContentLength: 64, ContentType: 'application/gzip', ETag: '"etag-1"' };
      }
      return {};
    });

    const emitGuardJobId = `bkp-emit-guard-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const events: string[] = [];
    await executePhysicalBackup(
      {
        jobId: emitGuardJobId,
        type: 'FULL',
        tablesIncluded: ['*'],
      },
      (evt) => {
        events.push(evt.step);
      },
      undefined,
      {
        resolveSpawnFn: () => ({
          cmd: process.execPath,
          args: ['-e', 'process.stdout.write("-- SQL DUMP CONTENT --\\n");'],
          env: process.env,
        }),
      }
    );

    assert.equal(updateCalls.length, 0, 'prisma.backupJob.update should never be called unconditionally');
    assert.ok(updateManyCalls.length >= 3, 'emit() and lifecycle writes must use updateMany');
    for (const call of updateManyCalls) {
      assert.equal(call.where.id, emitGuardJobId);
      assert.deepEqual(call.where.status, { in: ['PENDING', 'RUNNING'] });
    }
    assert.equal(events.includes('COMPLETED'), false, 'must not emit COMPLETED if job was already stopped');
  });
});

describe('Backups Queue (R2)', () => {
  const previousQueue = globalForQueue.backupQueue;

  afterEach(() => {
    mock.restoreAll();
    globalForQueue.backupQueue = previousQueue;
    globalForQueue.activeAbortControllers?.delete('job-active-1');
    globalForQueue.activeAbortControllers?.delete('job-pending-1');
  });

  it('abortRunningBackupJob aborts active controller and removes PENDING BullMQ job', async () => {
    const controller = new AbortController();
    globalForQueue.activeAbortControllers =
      globalForQueue.activeAbortControllers ?? new Map<string, AbortController>();
    globalForQueue.activeAbortControllers.set('job-active-1', controller);

    const removedIds: string[] = [];
    globalForQueue.backupQueue = {
      getJob: async (id: string) => {
        if (id === 'job-pending-1') {
          return {
            id,
            remove: async () => {
              removedIds.push(id);
            },
          };
        }
        return undefined;
      },
    };

    const activeResult = await abortRunningBackupJob('job-active-1');
    assert.equal(activeResult, true);
    assert.equal(controller.signal.aborted, true);

    const pendingResult = await abortRunningBackupJob('job-pending-1');
    assert.equal(pendingResult, true);
    assert.deepEqual(removedIds, ['job-pending-1']);
  });

  it('abortRunningBackupJob handles already-moved/locked or missing BullMQ jobs gracefully', async () => {
    globalForQueue.backupQueue = {
      getJob: async (id: string) => {
        if (id === 'job-locked') {
          return {
            id,
            remove: async () => {
              throw new Error('Job is locked by active worker');
            },
          };
        }
        return undefined;
      },
    };

    assert.equal(await abortRunningBackupJob('job-missing'), false);
    assert.equal(await abortRunningBackupJob('job-locked'), false);
  });
});

describe('BackupsService & Routes (R1 & R2)', () => {
  const service = BackupsService.getInstance();
  const previousQueue = globalForQueue.backupQueue;
  const previousInternalKey = process.env.INTERNAL_SERVICE_KEY;

  afterEach(() => {
    restoreStubs();
    globalForQueue.backupQueue = previousQueue;
    if (previousInternalKey === undefined) delete process.env.INTERNAL_SERVICE_KEY;
    else process.env.INTERNAL_SERVICE_KEY = previousInternalKey;
  });

  it('executeRestore aligns confirmationPhrase and enforces Two-Man Rule, 6-digit OTP, and prod blocklist', async () => {
    stubMethod(prisma.backupJob, 'findFirst', async () => ({
      id: 'bkp-latest-1',
      s3Key: 'backups/prod/full/bkp-latest-1.sql.gz',
      walStopLsn: '0/5555',
    }));
    stubMethod(prisma.setting, 'findMany', async () => []);
    mock.method(S3Client.prototype, 'send', async () => ({
      ContentLength: 2048,
      ContentType: 'application/gzip',
      ETag: '"etag-restore"',
    }));

    const baseProd = {
      targetTimestamp: '2026-11-20T12:00:00Z',
      targetEnvironment: 'PRODUCTION_ROLLBACK' as const,
      confirmationPhrase: 'CONFIRM-RESTORE-POINT-IN-TIME',
      dualAdminApprovalCode: 'ADM-9941',
      otpToken: '123456',
    };

    // Legacy broken phrase rejected
    await assert.rejects(
      () =>
        service.executeRestore(
          { ...baseProd, confirmationPhrase: 'RESTORE_JAHAT_CONFIRM' },
          { id: 'admin-1', name: 'Admin' }
        ),
      /CONFIRM-RESTORE-POINT-IN-TIME/
    );

    // Two-Man Rule: dualAdminApprovalCode === authUser.id rejected
    await assert.rejects(
      () =>
        service.executeRestore(
          { ...baseProd, dualAdminApprovalCode: 'admin-1' },
          { id: 'admin-1', name: 'Admin' }
        ),
      /Two-Man Rule/
    );

    // Non-6-digit OTP rejected
    await assert.rejects(
      () => service.executeRestore({ ...baseProd, otpToken: '12345' }, { id: 'admin-1' }),
      /۶ رقم/
    );
    await assert.rejects(
      () => service.executeRestore({ ...baseProd, otpToken: '12ab56' }, { id: 'admin-1' }),
      /۶ رقم/
    );

    // Production dummy approval codes & OTP 999888 blocked
    for (const dummy of ['SUPER-ADMIN-DIRECT-KEY', 'MINIMAL-DEV-APPROVAL', 'TEST-KEY']) {
      await assert.rejects(
        () =>
          service.executeRestore(
            { ...baseProd, dualAdminApprovalCode: dummy },
            { id: 'admin-1' }
          ),
        /مجاز نیست/
      );
    }
    await assert.rejects(
      () => service.executeRestore({ ...baseProd, otpToken: '999888' }, { id: 'admin-1' }),
      /999888|تست/
    );

    // Valid production restore succeeds
    const prodRes = await service.executeRestore(baseProd, { id: 'admin-1', name: 'Admin One' });
    assert.equal(prodRes.success, true);
    assert.equal(prodRes.environment, 'PRODUCTION_ROLLBACK');

    // Valid staging restore succeeds
    const stagingRes = await service.executeRestore(
      {
        targetTimestamp: '2026-11-20T12:00:00Z',
        targetEnvironment: 'STAGING_SANDBOX',
        confirmationPhrase: 'CONFIRM-RESTORE-TO-STAGING',
        dualAdminApprovalCode: 'ADM-9941',
        otpToken: '123456',
      },
      { id: 'admin-1', name: 'Admin One' }
    );
    assert.equal(stagingRes.success, true);
    assert.equal(stagingRes.environment, 'STAGING_SANDBOX');

    // Staging MINIMAL policy accepts CONFIRM while production still rejects it
    const minimalStaging = await service.executeRestore(
      {
        targetTimestamp: '2026-11-20T12:00:00Z',
        targetEnvironment: 'STAGING_SANDBOX',
        confirmationPhrase: 'CONFIRM',
        dualAdminApprovalCode: 'ADM-9941',
        otpToken: '123456',
        policy: 'MINIMAL',
      },
      { id: 'admin-1' }
    );
    assert.equal(minimalStaging.success, true);

    await assert.rejects(
      () =>
        service.executeRestore(
          {
            ...baseProd,
            confirmationPhrase: 'CONFIRM',
            policy: 'MINIMAL',
          },
          { id: 'admin-1' }
        ),
      /CONFIRM-RESTORE-POINT-IN-TIME/
    );
  });

  it('runPreflightDiagnostic measures diskSpaceFreeBytes via fs.promises.statfs(os.tmpdir())', async () => {
    stubMethod(prisma, '$queryRaw', async () => [{ ok: 1 }]);
    stubMethod(prisma.setting, 'findMany', async () => []);
    mock.method(S3Client.prototype, 'send', async () => ({}));

    const statfsPaths: string[] = [];
    mock.method(fs.promises, 'statfs', async (p: fs.PathLike) => {
      statfsPaths.push(String(p));
      return {
        type: 0,
        bsize: 4096,
        blocks: 1000000,
        bfree: 500000,
        bavail: 250000,
        files: 1000,
        ffree: 500,
      };
    });

    const report = await service.runPreflightDiagnostic();
    assert.deepEqual(statfsPaths, [os.tmpdir()]);
    assert.equal(report.preflightReport.diskSpaceFreeBytes, 4096 * 250000);
  });

  it('stopBackupJob and POST /:jobId/stop handle 404, completed 409, and PENDING BullMQ removal', async () => {
    process.env.INTERNAL_SERVICE_KEY = 'test-internal-service-key';
    const removedJobIds: string[] = [];
    globalForQueue.backupQueue = {
      getJob: async (id: string) =>
        id === 'job-pending'
          ? {
              id,
              remove: async () => {
                removedJobIds.push(id);
              },
            }
          : undefined,
    };

    const app = Fastify();
    await app.register(backupsRoutes, { prefix: '/api/v1/admin/backups' });

    const authHeaders = {
      'x-internal-service-key': 'test-internal-service-key',
      'x-user-role': 'ADMIN',
    };

    try {
      // 1. Missing job -> BackupHttpError(404) -> HTTP 404
      stubMethod(prisma.backupJob, 'findUnique', async () => null);
      await assert.rejects(() => service.stopBackupJob('missing-job'), (err: unknown) => {
        assert.ok(err instanceof BackupHttpError);
        assert.equal(err.statusCode, 404);
        return true;
      });

      const res404 = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/backups/missing-job/stop',
        headers: authHeaders,
      });
      assert.equal(res404.statusCode, 404);
      assert.equal(res404.json().success, false);

      // 2. Already COMPLETED job -> { success: false } -> HTTP 409
      stubMethod(prisma.backupJob, 'findUnique', async () => ({
        id: 'job-done',
        status: 'COMPLETED',
        progress: 100,
      }));
      const res409 = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/backups/job-done/stop',
        headers: authHeaders,
      });
      assert.equal(res409.statusCode, 409);
      assert.equal(res409.json().success, false);

      // 3. PENDING job -> removed from BullMQ, DB updated to FAILED, HTTP 200
      stubMethod(prisma.backupJob, 'findUnique', async () => ({
        id: 'job-pending',
        status: 'PENDING',
        progress: 2,
      }));
      const dbUpdates: any[] = [];
      stubMethod(prisma.backupJob, 'update', async (args: any) => {
        dbUpdates.push(args);
        return { id: 'job-pending', status: 'FAILED' };
      });

      const res200 = await app.inject({
        method: 'POST',
        url: '/api/v1/admin/backups/job-pending/stop',
        headers: authHeaders,
      });
      assert.equal(res200.statusCode, 200);
      assert.equal(res200.json().success, true);
      assert.deepEqual(removedJobIds, ['job-pending']);
      assert.equal(dbUpdates.length, 1);
      assert.equal(dbUpdates[0].data.status, 'FAILED');
    } finally {
      await app.close();
    }
  });
});

describe('S3 Backup Upload Stream Cleanup (R4)', () => {
  const originalS3AccessKey = process.env.S3_ACCESS_KEY_ID;
  const originalS3SecretKey = process.env.S3_SECRET_ACCESS_KEY;
  const originalS3Bucket = process.env.S3_BUCKET_NAME;

  afterEach(() => {
    restoreStubs();
    if (originalS3AccessKey === undefined) delete process.env.S3_ACCESS_KEY_ID;
    else process.env.S3_ACCESS_KEY_ID = originalS3AccessKey;

    if (originalS3SecretKey === undefined) delete process.env.S3_SECRET_ACCESS_KEY;
    else process.env.S3_SECRET_ACCESS_KEY = originalS3SecretKey;

    if (originalS3Bucket === undefined) delete process.env.S3_BUCKET_NAME;
    else process.env.S3_BUCKET_NAME = originalS3Bucket;
  });

  it('uploadBackupFileToS3 closes ReadStream before rejecting when PutObjectCommand fails without reading Body', async () => {
    process.env.S3_ACCESS_KEY_ID = 'minioadmin';
    process.env.S3_SECRET_ACCESS_KEY = 'minioadmin';
    process.env.S3_BUCKET_NAME = 'jahat-backups-test';
    stubMethod(prisma.setting, 'findMany', async () => []);

    const tempFile = path.join(
      os.tmpdir(),
      `jahat-s3-reject-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.sql.gz`
    );
    await fs.promises.writeFile(tempFile, 'dummy-gzip-content');

    let capturedStream: fs.ReadStream | undefined;
    mock.method(S3Client.prototype, 'send', async (command: any) => {
      const name = command?.constructor?.name;
      if (name === 'HeadBucketCommand') return {};
      if (name === 'PutObjectCommand') {
        capturedStream = command?.input?.Body;
        throw new Error('Simulated S3 PutObject rejection');
      }
      return {};
    });

    try {
      await assert.rejects(
        () => uploadBackupFileToS3('backups/test/reject.sql.gz', tempFile),
        /Simulated S3 PutObject rejection/
      );
      assert.ok(capturedStream, 'PutObjectCommand should receive a ReadStream Body');
      assert.equal(capturedStream.closed, true, 'ReadStream must be closed before reject propagates');
      assert.equal(capturedStream.destroyed, true, 'ReadStream must be destroyed on early reject');

      // Simulate backups.executor.ts finally unlink immediately after uploadBackupFileToS3 rejects
      await fs.promises.unlink(tempFile);
    } finally {
      await fs.promises.unlink(tempFile).catch(() => {});
    }
  });

  it('uploadBackupFileToS3 closes ReadStream before resolving when PutObjectCommand resolves without reading Body', async () => {
    process.env.S3_ACCESS_KEY_ID = 'minioadmin';
    process.env.S3_SECRET_ACCESS_KEY = 'minioadmin';
    process.env.S3_BUCKET_NAME = 'jahat-backups-test';
    stubMethod(prisma.setting, 'findMany', async () => []);

    const tempFile = path.join(
      os.tmpdir(),
      `jahat-s3-unread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.sql.gz`
    );
    await fs.promises.writeFile(tempFile, 'dummy-gzip-content');

    let capturedStream: fs.ReadStream | undefined;
    mock.method(S3Client.prototype, 'send', async (command: any) => {
      const name = command?.constructor?.name;
      if (name === 'HeadBucketCommand') return {};
      if (name === 'PutObjectCommand') {
        capturedStream = command?.input?.Body;
        return { ETag: '"etag-unread-body"' };
      }
      return {};
    });

    try {
      const result = await uploadBackupFileToS3('backups/test/unread.sql.gz', tempFile);
      assert.equal(result.etag, '"etag-unread-body"');
      assert.ok(capturedStream, 'PutObjectCommand should receive a ReadStream Body');
      assert.equal(capturedStream.closed, true, 'ReadStream must be closed before upload resolves');
      assert.equal(capturedStream.destroyed, true, 'ReadStream must be destroyed if unconsumed');

      await fs.promises.unlink(tempFile);
    } finally {
      await fs.promises.unlink(tempFile).catch(() => {});
    }
  });

  it('uploadBackupFileToS3 closes multipart UploadPartCommand ReadStreams and aborts upload on part failure', async () => {
    process.env.S3_ACCESS_KEY_ID = 'minioadmin';
    process.env.S3_SECRET_ACCESS_KEY = 'minioadmin';
    process.env.S3_BUCKET_NAME = 'jahat-backups-test';
    stubMethod(prisma.setting, 'findMany', async () => []);

    const tempFile = path.join(
      os.tmpdir(),
      `jahat-s3-multipart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.sql.gz`
    );
    await fs.promises.writeFile(tempFile, '');
    await fs.promises.truncate(tempFile, 50 * 1024 * 1024 + 1024);

    const capturedPartStreams: fs.ReadStream[] = [];
    let abortedUploadId: string | undefined;

    mock.method(S3Client.prototype, 'send', async (command: any) => {
      const name = command?.constructor?.name;
      if (name === 'HeadBucketCommand') return {};
      if (name === 'CreateMultipartUploadCommand') {
        return { UploadId: 'multipart-upload-1' };
      }
      if (name === 'UploadPartCommand') {
        capturedPartStreams.push(command?.input?.Body);
        if (command?.input?.PartNumber === 2) {
          throw new Error('Simulated part 2 failure');
        }
        return { ETag: `"etag-part-${command?.input?.PartNumber}"` };
      }
      if (name === 'AbortMultipartUploadCommand') {
        abortedUploadId = command?.input?.UploadId;
        return {};
      }
      return {};
    });

    try {
      await assert.rejects(
        () => uploadBackupFileToS3('backups/test/multipart-fail.sql.gz', tempFile),
        /Simulated part 2 failure/
      );
      assert.equal(abortedUploadId, 'multipart-upload-1');
      assert.equal(capturedPartStreams.length, 2);
      for (const stream of capturedPartStreams) {
        assert.equal(stream.closed, true, 'Every multipart ReadStream must be closed on failure');
        assert.equal(stream.destroyed, true, 'Every multipart ReadStream must be destroyed on failure');
      }

      await fs.promises.unlink(tempFile);
    } finally {
      await fs.promises.unlink(tempFile).catch(() => {});
    }
  });
});
