import { Queue, Worker, Job } from 'bullmq';
import { getRedisConnectionConfig } from '../../lib/redis.js';
import {
  executePhysicalBackup,
  PhysicalBackupJobPayload,
  ProgressCallback,
} from './backups.executor.js';

export const BACKUP_QUEUE_NAME = 'jahat-backups';

const globalForBackupQueue = globalThis as unknown as {
  backupQueue?: Queue<PhysicalBackupJobPayload>;
  backupWorker?: Worker<PhysicalBackupJobPayload>;
  activeAbortControllers?: Map<string, AbortController>;
};

const activeAbortControllers =
  globalForBackupQueue.activeAbortControllers ?? new Map<string, AbortController>();
globalForBackupQueue.activeAbortControllers = activeAbortControllers;

let progressSink: ProgressCallback = () => {};

export function setBackupProgressSink(cb: ProgressCallback): void {
  progressSink = cb;
}

export function getBackupQueue(): Queue<PhysicalBackupJobPayload> {
  if (!globalForBackupQueue.backupQueue) {
    const queue = new Queue<PhysicalBackupJobPayload>(BACKUP_QUEUE_NAME, {
      connection: getRedisConnectionConfig(),
      defaultJobOptions: {
        attempts: 1,
        removeOnComplete: 50,
        removeOnFail: 50,
      },
    });

    // Guardrail #1: explicit error listener on Redis/BullMQ queue
    queue.on('error', (err) => {
      console.warn('[CoreAPI BackupQueue Error]:', err?.message || err);
    });

    globalForBackupQueue.backupQueue = queue;
  }

  return globalForBackupQueue.backupQueue;
}

export function startBackupWorker(): Worker<PhysicalBackupJobPayload> {
  if (globalForBackupQueue.backupWorker) {
    return globalForBackupQueue.backupWorker;
  }

  const worker = new Worker<PhysicalBackupJobPayload>(
    BACKUP_QUEUE_NAME,
    async (job: Job<PhysicalBackupJobPayload>) => {
      const controller = new AbortController();
      activeAbortControllers.set(job.data.jobId, controller);
      try {
        await executePhysicalBackup(
          job.data,
          (event) => progressSink(event),
          controller.signal
        );
      } finally {
        activeAbortControllers.delete(job.data.jobId);
      }
    },
    {
      connection: getRedisConnectionConfig(),
      concurrency: 1,
    }
  );

  // Guardrail #1: explicit error listener on Redis/BullMQ worker
  worker.on('error', (err) => {
    console.warn('[CoreAPI BackupWorker Error]:', err?.message || err);
  });

  worker.on('failed', (job, err) => {
    console.error(`[BackupWorker] Job ${job?.data?.jobId || job?.id} failed:`, err?.message || err);
  });

  globalForBackupQueue.backupWorker = worker;
  return worker;
}

export async function enqueueBackupJob(
  payload: PhysicalBackupJobPayload
): Promise<'queued' | 'in-process'> {
  try {
    // Ensure worker is started in-process
    startBackupWorker();
    const queue = getBackupQueue();
    await queue.add('execute-backup', payload, {
      jobId: payload.jobId,
    });
    return 'queued';
  } catch (err: any) {
    console.warn(
      `[BackupQueue] Failed to enqueue job ${payload.jobId} to Redis BullMQ (${err?.message || err}); falling back to in-process async execution.`
    );
    const controller = new AbortController();
    activeAbortControllers.set(payload.jobId, controller);
    setImmediate(() => {
      executePhysicalBackup(payload, (evt) => progressSink(evt), controller.signal)
        .finally(() => activeAbortControllers.delete(payload.jobId));
    });
    return 'in-process';
  }
}

export async function abortRunningBackupJob(jobId: string): Promise<boolean> {
  let aborted = false;
  const controller = activeAbortControllers.get(jobId);
  if (controller) {
    controller.abort();
    aborted = true;
  }

  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  try {
    const queue = getBackupQueue();
    const queuedJob = await Promise.race([
      queue.getJob(jobId),
      new Promise<undefined>((resolve) => {
        timeoutId = setTimeout(() => resolve(undefined), 1500);
        timeoutId.unref?.();
      }),
    ]);
    if (queuedJob) {
      await queuedJob.remove();
      aborted = true;
    }
  } catch {
    // Gracefully ignore if job already moved to active, was removed, or Redis is unavailable
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }

  return aborted;
}
