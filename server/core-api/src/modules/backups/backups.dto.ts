import { Type, Static } from '@sinclair/typebox';

export enum TableCategory {
  IDENTITY = 'IDENTITY',             // User, Device, Session, PushSubscription
  CURRICULUM = 'CURRICULUM',         // Course, Chapter, Lesson, Roadmap, RoadmapNode, LessonProgress
  EXAMS = 'EXAMS',                   // Exam, Question, Submission, UserInVideoAnswer
  FINANCE = 'FINANCE',               // Order, OrderItem, Transaction, Coupon
  AI_VECTOR = 'AI_VECTOR',           // Document (pgvector), Chat, Message
  MEDIA = 'MEDIA',                   // VideoAsset, MediaAction, VideoComment
  AUDITING = 'AUDITING',             // AuditLog, Suggestion, Notification
}

export interface TableMetadata {
  name: string;
  category: TableCategory;
  estimatedRows: number;
  sizeBytes?: number;
  hasVectorExtension?: boolean;
  isPiiSensitive?: boolean;
}

export interface CustomAdvancedCheckOptions {
  scope: 'FULL' | 'SELECTIVE';
  includedTables: string[];
  excludedTables: string[];
  excludeVectorIndexes: boolean;
  mediaPaths: {
    includeRawMasters: boolean;
    includeHlsSegments: boolean;
    includeExamSubmissions: boolean;
    includeAvatars: boolean;
  };
  compressionLevel: number; // 1-9 (Zstandard)
  runPreflightCheck: boolean;
}

export interface BackupTelemetry {
  currentRpoSeconds: number;
  rpoStatus: 'HEALTHY' | 'DEGRADED' | 'CRITICAL';
  lastWalArchivedAt: string;
  projectedRtoSeconds: number;
  lastSuccessfulDrillAt: string;
  compliance32110: {
    localNvme: boolean;
    standbyReplica: boolean;
    offsiteS3: boolean;
    immutableWorm: boolean;
    zeroErrorsDrill?: boolean;
  };
  storageBreakdown: {
    relationalDbBytes: number;
    vectorEmbeddingsBytes: number;
    rawVideosBytes: number;
    hlsSegmentsBytes: number;
    examSubmissionsBytes: number;
    totalBackupBytes: number;
  };
}

export type BackupType = 'FULL' | 'DIFF' | 'INCR' | 'CUSTOM_SELECTIVE';
export type BackupStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';

export interface BackupJob {
  id: string;
  type: BackupType;
  status: BackupStatus;
  startedAt: string;
  completedAt?: string;
  sizeBytes: number;
  compressedBytes: number;
  compressionRatio: number;
  tablesIncluded: string[];
  walStartLsn: string;
  walStopLsn: string;
  s3Key: string;
  checksum: string;
  error?: string;
  createdBy?: string;
  note?: string;
  label?: string;
  progress?: number;
  executionLogSummary?: string[];
}

export interface DRDrillResult {
  drillId: string;
  executedAt: string;
  drillType: 'SYNTHETIC_RESTORE' | 'KEY_CONTINUITY' | 'TABLE_DROP_PITR';
  status: 'PASSED' | 'FAILED';
  rtoDurationSeconds: number;
  assertionsPassed: number;
  totalAssertions: number;
  verifiedCounts: {
    users: number;
    courses: number;
    exams: number;
    pgvectorSimilarityTest: boolean;
  };
  logs: string[];
  certificateUrl?: string;
}

export interface PreflightReport {
  diskSpaceFreeBytes: number;
  diskSpaceOk: boolean;
  walQueueBacklog: number;
  walQueueOk: boolean;
  s3Writable: boolean;
}

export interface CustomCheckResponse {
  jobId: string;
  status: BackupStatus;
  preflightReport: PreflightReport;
  streamUrl: string;
}

export interface TableItemInfo {
  name: string;
  estimatedRows: number;
  sizeBytes?: number;
  isPiiSensitive?: boolean;
  hasVectorExtension?: boolean;
}

export interface CategorizedTableGroup {
  category: TableCategory;
  labelFa: string;
  tables: TableItemInfo[];
}

export interface CategorizedTablesResponse {
  categories: CategorizedTableGroup[];
}

export interface BackupStreamProgressEvent {
  jobId: string;
  step: string;
  progress: number;
  status: BackupStatus;
  message: string;
  timestamp: string;
}

// -------------------------------------------------------------
// TypeBox Schemas for Fastify validation & Swagger OpenAPI Docs
// -------------------------------------------------------------

export const TelemetryResponseSchema = Type.Object({
  currentRpoSeconds: Type.Number(),
  rpoStatus: Type.Union([
    Type.Literal('HEALTHY'),
    Type.Literal('DEGRADED'),
    Type.Literal('CRITICAL'),
  ]),
  lastWalArchivedAt: Type.String(),
  projectedRtoSeconds: Type.Number(),
  lastSuccessfulDrillAt: Type.String(),
  compliance32110: Type.Object({
    localNvme: Type.Boolean(),
    standbyReplica: Type.Boolean(),
    offsiteS3: Type.Boolean(),
    immutableWorm: Type.Boolean(),
    zeroErrorsDrill: Type.Optional(Type.Boolean()),
  }),
  storageBreakdown: Type.Object({
    relationalDbBytes: Type.Number(),
    vectorEmbeddingsBytes: Type.Number(),
    rawVideosBytes: Type.Number(),
    hlsSegmentsBytes: Type.Number(),
    examSubmissionsBytes: Type.Number(),
    totalBackupBytes: Type.Number(),
  }),
});

export type TelemetryResponseType = Static<typeof TelemetryResponseSchema>;

export const TableItemSchema = Type.Object({
  name: Type.String(),
  estimatedRows: Type.Number(),
  sizeBytes: Type.Optional(Type.Number()),
  hasVectorExtension: Type.Optional(Type.Boolean()),
  isPiiSensitive: Type.Optional(Type.Boolean()),
});

export const CategorizedTableGroupSchema = Type.Object({
  category: Type.String(),
  labelFa: Type.String(),
  tables: Type.Array(TableItemSchema),
});

export const TablesResponseSchema = Type.Object({
  categories: Type.Array(CategorizedTableGroupSchema),
});

export type TablesResponseType = Static<typeof TablesResponseSchema>;

export const MediaPathsOptionSchema = Type.Object({
  includeRawMasters: Type.Optional(Type.Boolean({ default: false })),
  includeHlsSegments: Type.Optional(Type.Boolean({ default: false })),
  includeExamSubmissions: Type.Optional(Type.Boolean({ default: true })),
  includeAvatars: Type.Optional(Type.Boolean({ default: true })),
});

export const CustomCheckBodySchema = Type.Object({
  scope: Type.Optional(Type.Union([Type.Literal('FULL'), Type.Literal('SELECTIVE')], { default: 'SELECTIVE' })),
  includedTables: Type.Optional(Type.Array(Type.String())),
  excludedTables: Type.Optional(Type.Array(Type.String())),
  excludeVectorIndexes: Type.Optional(Type.Boolean({ default: true })),
  mediaPaths: Type.Optional(MediaPathsOptionSchema),
  compressionLevel: Type.Optional(Type.Integer({ minimum: 1, maximum: 9, default: 6 })),
  runPreflightCheck: Type.Optional(Type.Boolean({ default: true })),
  label: Type.Optional(Type.String()),
  note: Type.Optional(Type.String()),
});

export type CustomCheckBodyType = Static<typeof CustomCheckBodySchema>;

export const PreflightReportSchema = Type.Object({
  diskSpaceFreeBytes: Type.Number(),
  diskSpaceOk: Type.Boolean(),
  walQueueBacklog: Type.Number(),
  walQueueOk: Type.Boolean(),
  s3Writable: Type.Boolean(),
});

export const CustomCheckResponseSchema = Type.Object({
  jobId: Type.String(),
  status: Type.String(),
  preflightReport: PreflightReportSchema,
  streamUrl: Type.String(),
});

export type CustomCheckResponseType = Static<typeof CustomCheckResponseSchema>;

export const DrDrillBodySchema = Type.Object({
  drillType: Type.Optional(
    Type.Union([
      Type.Literal('SYNTHETIC_RESTORE'),
      Type.Literal('KEY_CONTINUITY'),
      Type.Literal('TABLE_DROP_PITR'),
    ], { default: 'SYNTHETIC_RESTORE' })
  ),
  targetTimestamp: Type.Optional(Type.String()),
});

export type DrDrillBodyType = Static<typeof DrDrillBodySchema>;

export const DrDrillResponseSchema = Type.Object({
  drillId: Type.String(),
  status: Type.Union([Type.Literal('PASSED'), Type.Literal('FAILED')]),
  rtoDurationSeconds: Type.Number(),
  assertionsPassed: Type.Number(),
  totalAssertions: Type.Number(),
  verifiedCounts: Type.Object({
    users: Type.Number(),
    courses: Type.Number(),
    exams: Type.Number(),
    pgvectorSimilarityTest: Type.Boolean(),
  }),
  logs: Type.Optional(Type.Array(Type.String())),
  certificateUrl: Type.Optional(Type.String()),
});

export type DrDrillResponseType = Static<typeof DrDrillResponseSchema>;

export const BackupJobSchema = Type.Object({
  id: Type.String(),
  type: Type.Union([
    Type.Literal('FULL'),
    Type.Literal('DIFF'),
    Type.Literal('INCR'),
    Type.Literal('CUSTOM_SELECTIVE'),
  ]),
  status: Type.Union([
    Type.Literal('PENDING'),
    Type.Literal('RUNNING'),
    Type.Literal('COMPLETED'),
    Type.Literal('FAILED'),
  ]),
  startedAt: Type.String(),
  completedAt: Type.Optional(Type.String()),
  sizeBytes: Type.Number(),
  compressedBytes: Type.Number(),
  compressionRatio: Type.Number(),
  tablesIncluded: Type.Array(Type.String()),
  walStartLsn: Type.String(),
  walStopLsn: Type.String(),
  s3Key: Type.String(),
  checksum: Type.String(),
  error: Type.Optional(Type.String()),
  createdBy: Type.Optional(Type.String()),
  note: Type.Optional(Type.String()),
  label: Type.Optional(Type.String()),
  progress: Type.Optional(Type.Number()),
  executionLogSummary: Type.Optional(Type.Array(Type.String())),
});

export type BackupJobType = Static<typeof BackupJobSchema>;

export const BackupJobResponseSchema = Type.Object({
  success: Type.Boolean(),
  job: BackupJobSchema,
});

export const BackupDownloadUrlResponseSchema = Type.Object({
  success: Type.Boolean(),
  jobId: Type.String(),
  s3Key: Type.String(),
  filename: Type.String(),
  downloadUrl: Type.String(),
  expiresInSeconds: Type.Number(),
  checksum: Type.String(),
  sizeBytes: Type.Number(),
});

export const BackupsListResponseSchema = Type.Object({
  success: Type.Boolean(),
  backups: Type.Array(BackupJobSchema),
  drills: Type.Array(DrDrillResponseSchema),
});

export type BackupsListResponseType = Static<typeof BackupsListResponseSchema>;

export const CreateBackupBodySchema = Type.Object({
  type: Type.Optional(
    Type.Union([
      Type.Literal('FULL'),
      Type.Literal('DIFF'),
      Type.Literal('INCR'),
    ], { default: 'FULL' })
  ),
  tablesIncluded: Type.Optional(Type.Array(Type.String())),
  note: Type.Optional(Type.String()),
  label: Type.Optional(Type.String()),
  compressionLevel: Type.Optional(Type.Integer({ minimum: 1, maximum: 9, default: 6 })),
});

export type CreateBackupBodyType = Static<typeof CreateBackupBodySchema>;

export const CreateBackupResponseSchema = Type.Object({
  success: Type.Boolean(),
  job: BackupJobSchema,
  message: Type.Optional(Type.String()),
});

export type CreateBackupResponseType = Static<typeof CreateBackupResponseSchema>;

export const RestoreBodySchema = Type.Object({
  targetTimestamp: Type.String(),
  targetLsn: Type.Optional(Type.String()),
  targetEnvironment: Type.Union([
    Type.Literal('STAGING_SANDBOX'),
    Type.Literal('PRODUCTION_ROLLBACK'),
  ], { default: 'STAGING_SANDBOX' }),
  confirmationPhrase: Type.String(),
  dualAdminApprovalCode: Type.String(),
  otpToken: Type.String(),
});

export type RestoreBodyType = Static<typeof RestoreBodySchema>;

export const RestoreResponseSchema = Type.Object({
  success: Type.Boolean(),
  message: Type.String(),
  jobId: Type.String(),
  targetTimestamp: Type.String(),
  targetLsn: Type.Optional(Type.String()),
  environment: Type.String(),
});

export type RestoreResponseType = Static<typeof RestoreResponseSchema>;

export const AcademicMarkerSchema = Type.Object({
  id: Type.String(),
  titleFa: Type.String(),
  type: Type.Union([
    Type.Literal('EXAM'),
    Type.Literal('VIDEO_ENCODE'),
    Type.Literal('MIGRATION'),
    Type.Literal('BACKUP'),
  ]),
  offsetHours: Type.Number(),
  lsn: Type.String(),
});

export type AcademicMarkerType = Static<typeof AcademicMarkerSchema>;

export const MilestonesResponseSchema = Type.Object({
  markers: Type.Array(AcademicMarkerSchema),
  currentLsn: Type.String(),
});

export type MilestonesResponseType = Static<typeof MilestonesResponseSchema>;


