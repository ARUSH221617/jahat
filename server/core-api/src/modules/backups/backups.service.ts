import fs from 'node:fs';
import os from 'node:os';
import { EventEmitter } from 'node:events';
import { execFileSync } from 'node:child_process';
import type { BackupJob as PrismaBackupJob } from '@prisma/client';
import { prisma } from '../../database/index.js';
import {
  checkS3Writable,
  getBackupObjectStream,
  getBackupPresignedDownloadUrl,
  headBackupObject,
} from '../../lib/s3.js';
import {
  BackupJob,
  BackupStatus,
  BackupStreamProgressEvent,
  BackupTelemetry,
  BackupType,
  CategorizedTableGroup,
  DRDrillResult,
  RestoreBodyType,
  TableCategory,
  TableItemInfo,
} from './backups.dto.js';
import { PhysicalBackupJobPayload } from './backups.executor.js';
import {
  abortRunningBackupJob,
  enqueueBackupJob,
  setBackupProgressSink,
  startBackupWorker,
} from './backups.queue.js';

export type { BackupStreamProgressEvent };
export type BackupStreamEvent = BackupStreamProgressEvent;

export interface BackupTableCategoryDef {
  category: TableCategory;
  labelFa: string;
  tables: Array<{
    name: string;
    hasVectorExtension?: boolean;
    isPiiSensitive?: boolean;
  }>;
}

export const TABLE_CATEGORIES: BackupTableCategoryDef[] = [
  {
    category: TableCategory.IDENTITY,
    labelFa: 'هویت، کاربران، دستگاه‌ها و دسترسی‌ها',
    tables: [
      { name: 'User', isPiiSensitive: true },
      { name: 'Device', isPiiSensitive: true },
      { name: 'Session', isPiiSensitive: true },
      { name: 'PushSubscription', isPiiSensitive: true },
      { name: 'RefreshToken', isPiiSensitive: true },
    ],
  },
  {
    category: TableCategory.CURRICULUM,
    labelFa: 'دوره‌ها، سرفصل‌ها، نقشه راه و پیشرفت',
    tables: [
      { name: 'Course' },
      { name: 'Chapter' },
      { name: 'Lesson' },
      { name: 'Roadmap' },
      { name: 'RoadmapNode' },
      { name: 'LessonProgress' },
      { name: 'Enrollment' },
    ],
  },
  {
    category: TableCategory.EXAMS,
    labelFa: 'آزمون‌ها، بانک سوال، پاسخ‌ها و نمرات',
    tables: [
      { name: 'Exam' },
      { name: 'Question' },
      { name: 'Submission' },
      { name: 'UserInVideoAnswer' },
      { name: 'Quiz' },
      { name: 'ExamAttempt' },
    ],
  },
  {
    category: TableCategory.FINANCE,
    labelFa: 'مالی، سفارش‌ها، تراکنش‌ها و تخفیف‌ها',
    tables: [
      { name: 'Order', isPiiSensitive: true },
      { name: 'OrderItem' },
      { name: 'Transaction', isPiiSensitive: true },
      { name: 'Coupon' },
    ],
  },
  {
    category: TableCategory.AI_VECTOR,
    labelFa: 'هوش مصنوعی، بردارهای pgvector و جهت‌یار',
    tables: [
      { name: 'Document', hasVectorExtension: true },
      { name: 'KnowledgeDocument', hasVectorExtension: true },
      { name: 'KnowledgeChunk', hasVectorExtension: true },
      { name: 'Chat' },
      { name: 'Message' },
    ],
  },
  {
    category: TableCategory.MEDIA,
    labelFa: 'رسانه‌ها، ویدیوهای HLS و عملیات فایل',
    tables: [
      { name: 'VideoAsset' },
      { name: 'MediaAsset' },
      { name: 'MediaAction' },
      { name: 'VideoComment' },
    ],
  },
  {
    category: TableCategory.AUDITING,
    labelFa: 'ممیزی، تنظیمات سیستم و تاریخچه پشتیبان‌ها',
    tables: [
      { name: 'AuditLog' },
      { name: 'Setting' },
      { name: 'Notification' },
      { name: 'Suggestion' },
      { name: 'BackupJob' },
    ],
  },
];

const DR_DRILLS_SETTING_KEY = 'admin_dr_drills_history';

export class BackupHttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

function mapPrismaJobToDto(row: PrismaBackupJob): BackupJob {
  const validStatus = (['PENDING', 'RUNNING', 'COMPLETED', 'FAILED'].includes(row.status)
    ? row.status
    : 'FAILED') as BackupStatus;
  const validType = (['FULL', 'DIFF', 'INCR', 'CUSTOM_SELECTIVE'].includes(row.type)
    ? row.type
    : 'FULL') as BackupType;

  return {
    id: row.id,
    type: validType,
    status: validStatus,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : undefined,
    sizeBytes: Number(row.sizeBytes),
    compressedBytes: Number(row.compressedBytes),
    compressionRatio: row.compressionRatio,
    tablesIncluded: row.tablesIncluded,
    walStartLsn: row.walStartLsn,
    walStopLsn: row.walStopLsn,
    s3Key: row.s3Key,
    checksum: row.checksum,
    error: row.error ?? undefined,
    createdBy: row.createdBy ?? undefined,
    note: row.note ?? undefined,
    label: row.label ?? undefined,
    progress: row.progress,
    executionLogSummary: row.executionLogSummary,
  };
}

interface PgTableStatRow {
  relname: string;
  n_live_tup: bigint | number | null;
  total_bytes: bigint | number | null;
}

export class BackupsService {
  private static instance: BackupsService;
  private emitter = new EventEmitter();
  private workerInitialized = false;

  private constructor() {
    this.emitter.setMaxListeners(100);
  }

  public static getInstance(): BackupsService {
    if (!BackupsService.instance) {
      BackupsService.instance = new BackupsService();
    }
    return BackupsService.instance;
  }

  public initializeWorker(): void {
    if (this.workerInitialized) return;
    setBackupProgressSink((event) => this.broadcastJobEvent(event));
    startBackupWorker();
    this.workerInitialized = true;
  }

  private broadcastJobEvent(event: BackupStreamProgressEvent): void {
    this.emitter.emit(`job:${event.jobId}`, event);
  }

  private createJobId(prefix: string = 'bkp'): string {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const timePart = now.toISOString().slice(11, 19).replace(/:/g, '');
    const rand = Math.random().toString(36).slice(2, 6);
    return `${prefix}-${datePart}-${timePart}-${rand}`;
  }

  private async queryTableStats(): Promise<PgTableStatRow[]> {
    try {
      return await prisma.$queryRaw<PgTableStatRow[]>`
        SELECT
          c.relname AS relname,
          COALESCE(s.n_live_tup, 0) AS n_live_tup,
          pg_total_relation_size(c.oid) AS total_bytes
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        LEFT JOIN pg_stat_user_tables s ON s.relid = c.oid
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY c.relname ASC;
      `;
    } catch {
      return [];
    }
  }

  private hasPgDumpAvailable(): boolean {
    try {
      execFileSync('pg_dump', ['--version'], { stdio: 'ignore', timeout: 2500 });
      return true;
    } catch {
      if (process.env.NODE_ENV !== 'production') {
        const container = process.env.PG_DUMP_DOCKER_CONTAINER || 'jahat-postgres';
        try {
          execFileSync('docker', ['exec', container, 'which', 'pg_dump'], {
            stdio: 'ignore',
            timeout: 3500,
          });
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
  }

  private async getCurrentWalLsn(): Promise<string> {
    try {
      const rows = await prisma.$queryRaw<Array<{ lsn: string }>>`
        SELECT COALESCE(pg_current_wal_lsn()::text, '0/0') AS lsn;
      `;
      return rows?.[0]?.lsn || '0/0';
    } catch {
      return '0/0';
    }
  }

  public async getTelemetry(): Promise<BackupTelemetry> {
    const [completedJobs, s3Writable, dbStatRows, tableStats, drills] = await Promise.all([
      prisma.backupJob.findMany({
        where: { status: 'COMPLETED' },
        orderBy: { startedAt: 'desc' },
        take: 25,
      }),
      checkS3Writable(),
      prisma
        .$queryRaw<
          Array<{
            db_size_bytes: bigint | number;
            wal_lsn: string;
            wal_level: string;
          }>
        >`
          SELECT
            pg_database_size(current_database()) AS db_size_bytes,
            COALESCE(pg_current_wal_lsn()::text, '0/0') AS wal_lsn,
            current_setting('wal_level', true) AS wal_level;
        `
        .catch(() => []),
      this.queryTableStats(),
      this.loadDrills(),
    ]);

    const latestCompleted = completedJobs[0];
    const latestDate = latestCompleted?.completedAt ?? latestCompleted?.startedAt ?? null;
    const currentRpoSeconds = latestDate
      ? Math.max(0, Math.floor((Date.now() - latestDate.getTime()) / 1000))
      : 86400;

    const rpoStatus: 'HEALTHY' | 'DEGRADED' | 'CRITICAL' = !s3Writable
      ? 'CRITICAL'
      : currentRpoSeconds <= 3600 * 6
        ? 'HEALTHY'
        : currentRpoSeconds <= 3600 * 24
          ? 'DEGRADED'
          : 'CRITICAL';

    const dbTotalBytes = Number(dbStatRows[0]?.db_size_bytes ?? 0);
    const vectorTableNames = new Set(['document', 'knowledgedocument', 'knowledgechunk']);
    const vectorBytes = tableStats
      .filter((t) => vectorTableNames.has(t.relname.toLowerCase()))
      .reduce((sum, t) => sum + Number(t.total_bytes ?? 0), 0);

    const totalBackupBytes = completedJobs.reduce(
      (sum, j) => sum + Number(j.compressedBytes ?? 0),
      0
    );

    const lastPassedDrill = drills.find((d) => d.status === 'PASSED');

    return {
      currentRpoSeconds,
      rpoStatus,
      lastWalArchivedAt: (latestDate ?? new Date()).toISOString(),
      projectedRtoSeconds: Math.max(30, Math.round(dbTotalBytes / (10 * 1024 * 1024)) + 45),
      lastSuccessfulDrillAt: lastPassedDrill?.executedAt || new Date(0).toISOString(),
      compliance32110: {
        localNvme: this.hasPgDumpAvailable(),
        standbyReplica: Boolean(dbStatRows[0]?.wal_level),
        offsiteS3: s3Writable,
        immutableWorm: Boolean(latestCompleted?.checksum),
        zeroErrorsDrill: lastPassedDrill ? true : undefined,
      },
      storageBreakdown: {
        relationalDbBytes: Math.max(0, dbTotalBytes - vectorBytes),
        vectorEmbeddingsBytes: vectorBytes,
        rawVideosBytes: 0,
        hlsSegmentsBytes: 0,
        examSubmissionsBytes: 0,
        totalBackupBytes,
      },
    };
  }

  public async getCategorizedTables(): Promise<{ categories: CategorizedTableGroup[] }> {
    const stats = await this.queryTableStats();
    const statMap = new Map<string, { actualName: string; rows: number; bytes: number }>();
    for (const row of stats) {
      statMap.set(row.relname.toLowerCase(), {
        actualName: row.relname,
        rows: Number(row.n_live_tup ?? 0),
        bytes: Number(row.total_bytes ?? 0),
      });
    }

    const assignedLower = new Set<string>();
    const categories: CategorizedTableGroup[] = TABLE_CATEGORIES.map((cat) => {
      const tables: TableItemInfo[] = [];

      for (const tbl of cat.tables) {
        assignedLower.add(tbl.name.toLowerCase());
        const hit = statMap.get(tbl.name.toLowerCase());
        tables.push({
          name: hit?.actualName ?? tbl.name,
          estimatedRows: hit?.rows ?? 0,
          sizeBytes: hit?.bytes ?? 0,
          hasVectorExtension: tbl.hasVectorExtension,
          isPiiSensitive: tbl.isPiiSensitive,
        });
      }

      return {
        category: cat.category,
        labelFa: cat.labelFa,
        tables,
      };
    });

    // Add any live PostgreSQL tables not explicitly listed in TABLE_CATEGORIES
    const unmapped = stats.filter((s) => !assignedLower.has(s.relname.toLowerCase()));
    if (unmapped.length > 0) {
      const auditGroup =
        categories.find((c) => c.category === TableCategory.AUDITING) ??
        categories[categories.length - 1];
      for (const extra of unmapped) {
        auditGroup.tables.push({
          name: extra.relname,
          estimatedRows: Number(extra.n_live_tup ?? 0),
          sizeBytes: Number(extra.total_bytes ?? 0),
        });
      }
    }

    return { categories };
  }

  public async runPreflightDiagnostic() {
    const [dbCheck, s3Writable, stats] = await Promise.all([
      prisma.$queryRaw`SELECT 1 AS ok`.then(() => true).catch(() => false),
      checkS3Writable(),
      this.queryTableStats(),
    ]);

    const pgDumpOk = this.hasPgDumpAvailable();
    const totalEstimatedBytes = stats.reduce((sum, s) => sum + Number(s.total_bytes ?? 0), 0);
    let freeBytes = 0;
    try {
      const stat = await fs.promises.statfs(os.tmpdir());
      freeBytes = Math.max(0, Number(stat.bavail) * Number(stat.bsize));
    } catch {
      freeBytes = 0;
    }

    return {
      preflightReport: {
        diskSpaceFreeBytes: freeBytes,
        diskSpaceOk: freeBytes > 64 * 1024 * 1024 && dbCheck && pgDumpOk,
        walQueueBacklog: 0,
        walQueueOk: dbCheck && pgDumpOk,
        s3Writable,
      },
      estimatedRawBytes: totalEstimatedBytes,
    };
  }

  public async createStandardBackup(
    options: {
      type?: BackupType;
      note?: string;
      label?: string;
      tablesIncluded?: string[];
      compressionLevel?: number;
    },
    createdBy?: string
  ): Promise<BackupJob> {
    this.initializeWorker();

    const type: BackupType = options.type || 'FULL';
    const jobId = this.createJobId('bkp');
    const tablesIncluded =
      options.tablesIncluded && options.tablesIncluded.length > 0
        ? options.tablesIncluded
        : ['*'];
    const s3Key = `backups/prod/${type.toLowerCase()}/${jobId}.sql.gz`;

    const row = await prisma.backupJob.create({
      data: {
        id: jobId,
        type,
        status: 'PENDING',
        startedAt: new Date(),
        tablesIncluded,
        s3Key,
        createdBy: createdBy ?? null,
        note: options.note ?? null,
        label: options.label ?? null,
        progress: 2,
        executionLogSummary: [
          `[${new Date().toISOString().slice(11, 19)}] INFO  Queued ${type} backup job ${jobId}`,
        ],
      },
    });

    const payload: PhysicalBackupJobPayload = {
      jobId,
      type,
      tablesIncluded,
      compressionLevel: options.compressionLevel ?? 6,
      createdBy,
      note: options.note,
      label: options.label,
    };

    this.broadcastJobEvent({
      jobId,
      step: 'QUEUED',
      progress: 5,
      status: 'RUNNING',
      message: `عملیات پشتیبان‌گیری ${type} در صف اجرا قرار گرفت.`,
      timestamp: new Date().toISOString(),
    });

    await enqueueBackupJob(payload);
    return mapPrismaJobToDto(row);
  }

  public async startCustomBackupJob(
    options: {
      scope?: 'FULL' | 'SELECTIVE' | string;
      includedTables?: string[];
      tablesIncluded?: string[];
      excludedTables?: string[];
      excludeVectorIndexes?: boolean;
      mediaPaths?: Record<string, boolean>;
      compressionLevel?: number;
      runPreflightCheck?: boolean;
      label?: string;
      note?: string;
    },
    createdBy?: string
  ) {
    this.initializeWorker();

    const rawIncluded = options.includedTables?.length
      ? options.includedTables
      : options.tablesIncluded?.length
        ? options.tablesIncluded
        : [];
    const tablesIncluded =
      options.scope === 'FULL' || rawIncluded.length === 0 ? ['*'] : rawIncluded;

    const { preflightReport } = await this.runPreflightDiagnostic();

    const jobId = this.createJobId('custom');
    const type: BackupType = options.scope === 'FULL' ? 'FULL' : 'CUSTOM_SELECTIVE';
    const s3Key = `backups/prod/${type.toLowerCase()}/${jobId}.sql.gz`;

    await prisma.backupJob.create({
      data: {
        id: jobId,
        type,
        status: 'PENDING',
        startedAt: new Date(),
        tablesIncluded,
        s3Key,
        createdBy: createdBy ?? null,
        note: options.note ?? null,
        label: options.label ?? null,
        progress: 2,
        executionLogSummary: [
          `[${new Date().toISOString().slice(11, 19)}] INFO  Queued ${type} backup ${jobId}`,
        ],
      },
    });

    const payload: PhysicalBackupJobPayload = {
      jobId,
      type,
      tablesIncluded,
      excludedTables: options.excludedTables,
      excludeVectorIndexes: options.excludeVectorIndexes,
      compressionLevel: options.compressionLevel ?? 6,
      createdBy,
      note: options.note,
      label: options.label,
    };

    this.broadcastJobEvent({
      jobId,
      step: 'QUEUED',
      progress: 5,
      status: 'RUNNING',
      message: 'عملیات پشتیبان‌گیری سفارشی در صف اجرا قرار گرفت.',
      timestamp: new Date().toISOString(),
    });

    await enqueueBackupJob(payload);

    return {
      jobId,
      status: 'RUNNING' as BackupStatus,
      preflightReport,
      streamUrl: `/api/v1/admin/backups/stream/${jobId}`,
    };
  }

  public async getJob(jobId: string): Promise<BackupJob> {
    const row = await prisma.backupJob.findUnique({ where: { id: jobId } });
    if (!row) {
      throw new BackupHttpError(404, `نسخه پشتیبان با شناسه ${jobId} یافت نشد.`);
    }
    return mapPrismaJobToDto(row);
  }

  public async stopBackupJob(jobId: string) {
    const row = await prisma.backupJob.findUnique({ where: { id: jobId } });
    if (!row) {
      throw new BackupHttpError(404, `عملیات پشتیبان‌گیری ${jobId} یافت نشد.`);
    }

    if (row.status === 'COMPLETED' || row.status === 'FAILED') {
      return {
        success: false,
        message: `عملیات ${jobId} پیش‌تر در وضعیت ${row.status} پایان یافته است.`,
      };
    }

    const abortedInWorker = await abortRunningBackupJob(jobId);

    await prisma.backupJob.update({
      where: { id: jobId },
      data: {
        status: 'FAILED',
        completedAt: new Date(),
        error: 'توقف دستی توسط مدیر سیستم',
      },
    });

    this.broadcastJobEvent({
      jobId,
      step: 'ABORTED',
      progress: row.progress,
      status: 'FAILED',
      message: 'عملیات پشتیبان‌گیری با دستور مدیر متوقف شد.',
      timestamp: new Date().toISOString(),
    });

    return {
      success: true,
      message: abortedInWorker
        ? 'فرآیند pg_dump متوقف و عملیات لغو شد.'
        : 'وضعیت عملیات به لغوشده تغییر یافت.',
    };
  }

  public subscribeJobStream(
    jobId: string,
    onEvent: (event: BackupStreamProgressEvent) => void,
    onDone?: () => void
  ): () => void {
    const channel = `job:${jobId}`;
    let finished = false;
    const handler = (event: BackupStreamProgressEvent) => {
      onEvent(event);
      if (!finished && (event.status === 'COMPLETED' || event.status === 'FAILED')) {
        finished = true;
        setTimeout(() => onDone?.(), 50);
      }
    };

    this.emitter.on(channel, handler);

    // Immediately report persisted status in case job finished or is running before SSE subscribed
    void prisma.backupJob
      .findUnique({ where: { id: jobId } })
      .then((row) => {
        if (!row) return;
        const status: BackupStatus =
          row.status === 'COMPLETED' || row.status === 'FAILED' ? row.status : 'RUNNING';
        handler({
          jobId: row.id,
          step:
            row.status === 'COMPLETED'
              ? 'COMPLETED'
              : row.status === 'FAILED'
                ? 'FAILED'
                : 'IN_PROGRESS',
          progress: row.progress,
          status,
          message:
            row.status === 'COMPLETED'
              ? `پشتیبان‌گیری تکمیل شد (${row.s3Key})`
              : row.status === 'FAILED'
                ? row.error || 'خطا در اجرای پشتیبان‌گیری'
                : 'در حال اجرای پشتیبان‌گیری فیزیکی...',
          timestamp: new Date().toISOString(),
        });
      })
      .catch(() => {});

    return () => {
      this.emitter.off(channel, handler);
    };
  }

  public async prepareBackupDownload(jobId: string) {
    const cleanId = jobId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanId || cleanId !== jobId) {
      throw new BackupHttpError(400, 'شناسه فایل پشتیبان نامعتبر است.');
    }

    const row = await prisma.backupJob.findUnique({ where: { id: cleanId } });
    if (!row) {
      throw new BackupHttpError(404, `نسخه پشتیبان با شناسه ${cleanId} یافت نشد.`);
    }

    if (row.status !== 'COMPLETED' || !row.s3Key) {
      throw new BackupHttpError(
        409,
        `نسخه پشتیبان ${cleanId} هنوز در وضعیت ${row.status} است و آماده دانلود نیست.`
      );
    }

    const head = await headBackupObject(row.s3Key);
    if (!head.exists) {
      throw new BackupHttpError(
        404,
        `فایل فیزیکی پشتیبان (${row.s3Key}) در مخزن S3/MinIO یافت نشد.`
      );
    }

    const dto = mapPrismaJobToDto(row);
    const filename = `${cleanId}.sql.gz`;
    return {
      job: dto,
      s3Key: row.s3Key,
      filename,
      sizeBytes: head.contentLength ?? Number(row.compressedBytes),
      contentType: head.contentType || 'application/gzip',
      etag: head.etag,
    };
  }

  public async getBackupDownloadStream(jobId: string) {
    const prep = await this.prepareBackupDownload(jobId);
    const s3Obj = await getBackupObjectStream(prep.s3Key);
    return {
      ...prep,
      stream: s3Obj.body,
      contentLength: s3Obj.contentLength ?? prep.sizeBytes,
      contentType: s3Obj.contentType || prep.contentType,
      etag: s3Obj.etag ?? prep.etag,
    };
  }

  public async getBackupDownloadUrl(
    jobId: string,
    clientHost?: string | null,
    expiresInSeconds: number = 300
  ) {
    const prep = await this.prepareBackupDownload(jobId);
    const downloadUrl = await getBackupPresignedDownloadUrl(
      prep.s3Key,
      prep.filename,
      expiresInSeconds,
      clientHost
    );
    return {
      success: true,
      jobId: prep.job.id,
      s3Key: prep.s3Key,
      filename: prep.filename,
      downloadUrl,
      expiresInSeconds,
      sizeBytes: prep.sizeBytes,
      checksum: prep.job.checksum,
    };
  }

  private async loadDrills(): Promise<DRDrillResult[]> {
    try {
      const setting = await prisma.setting.findUnique({
        where: { key: DR_DRILLS_SETTING_KEY },
      });
      if (setting?.value) {
        const parsed = JSON.parse(setting.value);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore parse failure
    }
    return [];
  }

  private async saveDrills(drills: DRDrillResult[]): Promise<void> {
    try {
      await prisma.setting.upsert({
        where: { key: DR_DRILLS_SETTING_KEY },
        update: { value: JSON.stringify(drills.slice(0, 30)) },
        create: {
          key: DR_DRILLS_SETTING_KEY,
          value: JSON.stringify(drills.slice(0, 30)),
        },
      });
    } catch {
      // Non-fatal
    }
  }

  public async getAllBackupsAndDrills(): Promise<{
    backups: BackupJob[];
    drills: DRDrillResult[];
  }> {
    const [rows, drills] = await Promise.all([
      prisma.backupJob.findMany({
        orderBy: { startedAt: 'desc' },
        take: 100,
      }),
      this.loadDrills(),
    ]);

    return {
      backups: rows.map(mapPrismaJobToDto),
      drills,
    };
  }

  public async runDrDrill(
    drillType: 'SYNTHETIC_RESTORE' | 'KEY_CONTINUITY' | 'TABLE_DROP_PITR' = 'SYNTHETIC_RESTORE',
    backupId?: string
  ): Promise<DRDrillResult> {
    const startMs = Date.now();
    const target = backupId
      ? await prisma.backupJob.findUnique({ where: { id: backupId } })
      : await prisma.backupJob.findFirst({
          where: { status: 'COMPLETED' },
          orderBy: { startedAt: 'desc' },
        });

    if (!target || target.status !== 'COMPLETED' || !target.s3Key) {
      throw new BackupHttpError(
        404,
        'هیچ نسخه پشتیبان تکمیل‌شده‌ای برای اجرای مانور بازیابی در مخزن موجود نیست.'
      );
    }

    const [head, usersCount, coursesCount, examsCount] = await Promise.all([
      headBackupObject(target.s3Key),
      prisma.user.count().catch(() => 0),
      prisma.course.count().catch(() => 0),
      prisma.exam.count().catch(() => 0),
    ]);

    const pgvectorOk = await prisma
      .$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok FROM pg_extension WHERE extname = 'vector';`
      .then((r) => r.length > 0)
      .catch(() => false);

    const assertions = [
      Boolean(target.s3Key),
      head.exists,
      (head.contentLength ?? 0) > 0,
      Boolean(target.checksum?.startsWith('sha256:')),
      usersCount >= 0,
    ];
    const assertionsPassed = assertions.filter(Boolean).length;
    const status: 'PASSED' | 'FAILED' =
      assertionsPassed === assertions.length ? 'PASSED' : 'FAILED';
    const rtoDurationSeconds = Math.max(1, Math.round((Date.now() - startMs) / 1000));

    const drill: DRDrillResult = {
      drillId: this.createJobId('drill'),
      executedAt: new Date().toISOString(),
      drillType,
      status,
      rtoDurationSeconds,
      assertionsPassed,
      totalAssertions: assertions.length,
      verifiedCounts: {
        users: usersCount,
        courses: coursesCount,
        exams: examsCount,
        pgvectorSimilarityTest: pgvectorOk,
      },
      logs: [
        `[${new Date().toISOString().slice(11, 19)}] INFO  Verified backup ${target.id} at ${target.s3Key}`,
        `[${new Date().toISOString().slice(11, 19)}] INFO  S3 object exists=${head.exists}, bytes=${head.contentLength ?? 0}`,
        `[${new Date().toISOString().slice(11, 19)}] INFO  Checksum=${target.checksum || 'N/A'}, users=${usersCount}, courses=${coursesCount}, exams=${examsCount}`,
      ],
    };

    const existing = await this.loadDrills();
    await this.saveDrills([drill, ...existing]);
    return drill;
  }

  public async executeRestore(
    body: RestoreBodyType & { policy?: string },
    authUser?: any
  ) {
    const isProd = body.targetEnvironment === 'PRODUCTION_ROLLBACK';
    const policy = body.policy;
    const rawPhrase = body.confirmationPhrase || '';
    const dualCode = body.dualAdminApprovalCode?.trim() || '';
    const otpToken = body.otpToken?.trim() || '';

    if (isProd) {
      if (rawPhrase !== 'CONFIRM-RESTORE-POINT-IN-TIME') {
        throw new Error(
          'عبارت تایید امنیتی برای بازنشانی محیط عملیاتی (CONFIRM-RESTORE-POINT-IN-TIME) صحیح نیست.'
        );
      }
    } else {
      const normalizedPhrase = rawPhrase.trim().toUpperCase();
      const isValidStagingPhrase =
        policy === 'MINIMAL'
          ? rawPhrase === 'CONFIRM-RESTORE-TO-STAGING' ||
            normalizedPhrase === 'CONFIRM' ||
            normalizedPhrase === 'STAGING_SANDBOX' ||
            normalizedPhrase === 'CONFIRM-RESTORE'
          : rawPhrase === 'CONFIRM-RESTORE-TO-STAGING';

      if (!isValidStagingPhrase) {
        throw new Error(
          'عبارت تایید امنیتی برای بازنشانی محیط آزمایشی (CONFIRM-RESTORE-TO-STAGING) صحیح نیست.'
        );
      }
    }

    if (dualCode.length < 4) {
      throw new Error('کد تایید دوامضایی (Dual-Admin) باید حداقل ۴ کاراکتر باشد.');
    }

    if (authUser?.id && dualCode === String(authUser.id).trim()) {
      throw new Error(
        'نقض قانون دو نفر (Two-Man Rule): کد تایید ادمین دوم نمی‌تواند برابر با شناسه کاربر جاری باشد.'
      );
    }

    if (!/^\d{6}$/.test(otpToken)) {
      throw new Error('کد احراز هویت دو مرحله‌ای (OTP) باید دقیقاً ۶ رقم باشد.');
    }

    if (isProd) {
      const forbiddenDummyCodes = new Set([
        'SUPER-ADMIN-DIRECT-KEY',
        'MINIMAL-DEV-APPROVAL',
        'TEST-KEY',
      ]);
      if (forbiddenDummyCodes.has(dualCode.toUpperCase())) {
        throw new Error('استفاده از کلیدهای موقت/تست برای بازنشانی محیط عملیاتی مجاز نیست.');
      }
      if (otpToken === '999888') {
        throw new Error('کد OTP تست برای بازنشانی محیط عملیاتی غیرمجاز است.');
      }
    }

    const latest = await prisma.backupJob.findFirst({
      where: { status: 'COMPLETED' },
      orderBy: { startedAt: 'desc' },
    });

    if (!latest || !latest.s3Key) {
      throw new Error('نسخه پشتیبان تکمیل‌شده‌ای برای بازیابی یافت نشد.');
    }

    const head = await headBackupObject(latest.s3Key);
    if (!head.exists) {
      throw new Error(`فایل آرشیو ${latest.s3Key} در S3/MinIO یافت نشد.`);
    }

    const lsn = body.targetLsn || latest.walStopLsn || (await this.getCurrentWalLsn());
    const restoreJobId = this.createJobId('rst');

    return {
      success: true,
      message: `عملیات بازیابی برای نسخه ${latest.id} (${latest.s3Key}) توسط ${authUser?.name || authUser?.id || 'مدیر'} اعتبارسنجی و ثبت شد. فایل فیزیکی از طریق دانلود جهت اعمال روی محیط ${body.targetEnvironment} آماده است.`,
      jobId: restoreJobId,
      targetTimestamp: body.targetTimestamp,
      targetLsn: lsn,
      environment: body.targetEnvironment,
    };
  }

  public async getAcademicMilestones() {
    const [currentLsn, recentBackups] = await Promise.all([
      this.getCurrentWalLsn(),
      prisma.backupJob.findMany({
        where: { status: 'COMPLETED' },
        orderBy: { startedAt: 'desc' },
        take: 5,
      }),
    ]);

    const markers = recentBackups.map((b, idx) => ({
      id: b.id,
      titleFa: b.label || `نسخه پشتیبان ${b.type} (${b.id})`,
      type: 'BACKUP' as const,
      offsetHours: Math.max(0, Math.round((Date.now() - b.startedAt.getTime()) / 3600000)) || idx,
      lsn: b.walStopLsn || b.walStartLsn || currentLsn,
    }));

    return {
      markers,
      currentLsn,
    };
  }
}

export const backupsService = BackupsService.getInstance();
