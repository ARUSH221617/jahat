// Backup & Disaster Recovery Domain Types

export enum TableCategory {
  IDENTITY = "IDENTITY",             // User, Device, Session, PushSubscription
  CURRICULUM = "CURRICULUM",         // Course, Chapter, Lesson, Roadmap, RoadmapNode, LessonProgress
  EXAMS = "EXAMS",                   // Exam, Question, Submission, UserInVideoAnswer
  FINANCE = "FINANCE",               // Order, OrderItem, Transaction, Coupon
  AI_VECTOR = "AI_VECTOR",           // Document (pgvector), Chat, Message
  MEDIA = "MEDIA",                   // VideoAsset, MediaAction, VideoComment
  AUDITING = "AUDITING"              // AuditLog, Suggestion, Notification
}

export interface TableMetadata {
  name: string;
  category: TableCategory;
  estimatedRows: number;
  sizeBytes: number;
  hasVectorExtension: boolean;
  isPiiSensitive: boolean;
}

export interface CustomAdvancedCheckOptions {
  scope: "FULL" | "SELECTIVE";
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

export interface PreflightCheckResult {
  diskFreeBytes: number;
  diskRequiredBytes: number;
  diskSpaceCheck: "PASS" | "WARN" | "FAIL";
  walBacklogSegments: number;
  walQueueCheck: "PASS" | "WARN" | "FAIL";
  s3Connectivity: boolean;
  s3WriteCheck: "PASS" | "FAIL";
  pgvectorExtensionVersion?: string;
  overallStatus: "READY" | "WARNING" | "BLOCKED";
  message: string;
}

export interface BackupTelemetry {
  currentRpoSeconds: number;
  rpoStatus: "HEALTHY" | "DEGRADED" | "CRITICAL";
  lastWalArchivedAt: string;
  projectedRtoSeconds: number;
  lastSuccessfulDrillAt: string;
  compliance32110: {
    localNvme: boolean;
    standbyReplica: boolean;
    offsiteS3: boolean;
    immutableWorm: boolean;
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

export type BackupType = "FULL" | "DIFF" | "INCR" | "CUSTOM_SELECTIVE";
export type BackupStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";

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
}

export interface DRDrillResult {
  drillId: string;
  executedAt: string;
  drillType: "SYNTHETIC_RESTORE" | "KEY_CONTINUITY" | "TABLE_DROP_PITR";
  status: "PASSED" | "FAILED" | "RUNNING";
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

export type RestoreSafeguardPolicy =
  | "SUPER_ADMIN_ONLY"
  | "MINIMAL"
  | "STRICT_MULTI_STEP";

export interface PITRRecoveryRequest {
  targetTimestamp: string;
  targetLsn?: string;
  targetEnvironment: "STAGING_SANDBOX" | "PRODUCTION_ROLLBACK";
  confirmationPhrase?: string;
  dualAdminApprovalCode?: string;
  otpToken?: string;
  policy?: RestoreSafeguardPolicy;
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
  job?: BackupJob;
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

export interface AcademicMarker {
  id: string;
  label: string;
  time: string;
  type: "EXAM" | "COURSE" | "WAL";
  lsn?: string;
}

export interface MilestonesResponse {
  markers: AcademicMarker[];
  currentLsn?: string;
}

export interface CreateBackupRequest {
  type?: "FULL" | "DIFF" | "INCR";
  label?: string;
  note?: string;
  scope?: "FULL" | "SELECTIVE";
  includedCategories?: TableCategory[];
  includedTables?: string[];
  excludeVectorIndexes?: boolean;
  excludeHeavyFiles?: boolean;
  compressionLevel?: number;
}

export interface BackupStreamProgressEvent {
  jobId: string;
  step: string;
  progress: number;
  status: BackupStatus;
  message: string;
  timestamp: string;
}

export interface BackupsListResponse {
  success: boolean;
  backups: BackupJob[];
  drills: DRDrillResult[];
  telemetry?: BackupTelemetry;
}

export interface RestoreResponse {
  success: boolean;
  restoreId?: string;
  status: string;
  targetEnvironment: "STAGING_SANDBOX" | "PRODUCTION_ROLLBACK";
  targetTimestamp: string;
  message: string;
}
