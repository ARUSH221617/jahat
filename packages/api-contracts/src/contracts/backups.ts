// Typed API Contracts & Client Methods for Enterprise Backup & DR System

export type BackupTableCategory =
  | 'IDENTITY'
  | 'CURRICULUM'
  | 'EXAMS'
  | 'FINANCE'
  | 'AI_VECTOR'
  | 'MEDIA'
  | 'AUDITING';

export type BackupType = 'FULL' | 'DIFF' | 'INCR' | 'CUSTOM_SELECTIVE';
export type BackupStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
export type DRDrillType = 'SYNTHETIC_RESTORE' | 'KEY_CONTINUITY' | 'TABLE_DROP_PITR';
export type RestoreSafeguardPolicy = 'SUPER_ADMIN_ONLY' | 'MINIMAL' | 'STRICT_MULTI_STEP';

export interface BackupTelemetryDto {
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

export interface TableItemInfoDto {
  name: string;
  estimatedRows: number;
  sizeBytes?: number;
  isPiiSensitive?: boolean;
  hasVectorExtension?: boolean;
}

export interface CategorizedTableGroupDto {
  category: BackupTableCategory;
  labelFa: string;
  tables: TableItemInfoDto[];
}

export interface CategorizedTablesResponseDto {
  categories: CategorizedTableGroupDto[];
}

export interface AcademicMarkerDto {
  id: string;
  label: string;
  time: string;
  type: 'EXAM' | 'COURSE' | 'WAL';
  lsn?: string;
}

export interface MilestonesResponseDto {
  markers: AcademicMarkerDto[];
  currentLsn?: string;
}

export interface BackupJobDto {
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

export interface DRDrillResultDto {
  drillId: string;
  executedAt: string;
  drillType: DRDrillType;
  status: 'PASSED' | 'FAILED' | 'RUNNING';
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

export interface CustomAdvancedCheckRequestDto {
  scope?: 'FULL' | 'SELECTIVE';
  includedTables?: string[];
  excludedTables?: string[];
  excludeVectorIndexes?: boolean;
  mediaPaths?: {
    includeRawMasters?: boolean;
    includeHlsSegments?: boolean;
    includeExamSubmissions?: boolean;
    includeAvatars?: boolean;
  };
  compressionLevel?: number;
  runPreflightCheck?: boolean;
  label?: string;
  note?: string;
}

export interface PreflightReportDto {
  diskSpaceFreeBytes: number;
  diskSpaceOk: boolean;
  walQueueBacklog: number;
  walQueueOk: boolean;
  s3Writable: boolean;
}

export interface CustomCheckResponseDto {
  jobId: string;
  status: BackupStatus;
  preflightReport: PreflightReportDto;
  streamUrl: string;
  job?: BackupJobDto;
}

export interface CreateBackupRequestDto {
  type?: 'FULL' | 'DIFF' | 'INCR';
  label?: string;
  note?: string;
  scope?: 'FULL' | 'SELECTIVE';
  includedCategories?: BackupTableCategory[];
  includedTables?: string[];
  excludeVectorIndexes?: boolean;
  excludeHeavyFiles?: boolean;
  compressionLevel?: number;
}

export interface CreateBackupResponseDto {
  success: boolean;
  job: BackupJobDto;
  message: string;
}

export interface BackupsListResponseDto {
  success: boolean;
  backups: BackupJobDto[];
  drills: DRDrillResultDto[];
  telemetry?: BackupTelemetryDto;
}

export interface BackupJobResponseDto {
  success: boolean;
  job: BackupJobDto;
}

export interface DrDrillRequestDto {
  drillType?: DRDrillType;
  targetTimestamp?: string;
}

export interface PITRRestoreRequestDto {
  targetTimestamp: string;
  targetLsn?: string;
  targetEnvironment: 'STAGING_SANDBOX' | 'PRODUCTION_ROLLBACK';
  confirmationPhrase?: string;
  dualAdminApprovalCode?: string;
  otpToken?: string;
  policy?: RestoreSafeguardPolicy;
}

export interface PITRRestoreResponseDto {
  success: boolean;
  restoreId?: string;
  status: string;
  targetEnvironment: 'STAGING_SANDBOX' | 'PRODUCTION_ROLLBACK';
  targetTimestamp: string;
  message: string;
}

export interface StopBackupResponseDto {
  success: boolean;
  message: string;
}

export interface BackupDownloadUrlResponseDto {
  success: boolean;
  url: string;
  expiresInSeconds: number;
  filename: string;
}

export const BACKUPS_ENDPOINTS = {
  list: { method: 'GET' as const, path: '/api/v1/admin/backups' },
  create: { method: 'POST' as const, path: '/api/v1/admin/backups' },
  getById: (id: string) => ({
    method: 'GET' as const,
    path: `/api/v1/admin/backups/${encodeURIComponent(id)}`,
  }),
  telemetry: { method: 'GET' as const, path: '/api/v1/admin/backups/telemetry' },
  tables: { method: 'GET' as const, path: '/api/v1/admin/backups/tables' },
  milestones: { method: 'GET' as const, path: '/api/v1/admin/backups/milestones' },
  customCheck: { method: 'POST' as const, path: '/api/v1/admin/backups/custom-check' },
  drDrill: { method: 'POST' as const, path: '/api/v1/admin/backups/dr-drill' },
  restore: { method: 'POST' as const, path: '/api/v1/admin/backups/restore' },
  stop: (jobId: string) => ({
    method: 'POST' as const,
    path: `/api/v1/admin/backups/${encodeURIComponent(jobId)}/stop`,
  }),
  downloadUrl: (id: string, expiresIn?: number) => ({
    method: 'GET' as const,
    path: `/api/v1/admin/backups/${encodeURIComponent(id)}/download-url${
      expiresIn ? `?expiresIn=${encodeURIComponent(String(expiresIn))}` : ''
    }`,
  }),
  stream: (jobId: string) => ({
    method: 'GET' as const,
    path: `/api/v1/admin/backups/stream/${encodeURIComponent(jobId)}`,
  }),
} as const;

export type ApiRequestFn = <T = unknown>(endpoint: string, options?: RequestInit) => Promise<T>;

export function createBackupsContract(getBaseUrl: () => string, request: ApiRequestFn) {
  return {
    list: () => request<BackupsListResponseDto>(BACKUPS_ENDPOINTS.list.path),
    create: (data: CreateBackupRequestDto) =>
      request<CreateBackupResponseDto>(BACKUPS_ENDPOINTS.create.path, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getById: (id: string) =>
      request<BackupJobResponseDto>(BACKUPS_ENDPOINTS.getById(id).path),
    getTelemetry: () =>
      request<BackupTelemetryDto>(BACKUPS_ENDPOINTS.telemetry.path),
    getTables: () =>
      request<CategorizedTablesResponseDto>(BACKUPS_ENDPOINTS.tables.path),
    getMilestones: () =>
      request<MilestonesResponseDto>(BACKUPS_ENDPOINTS.milestones.path),
    runCustomCheck: (data: CustomAdvancedCheckRequestDto) =>
      request<CustomCheckResponseDto>(BACKUPS_ENDPOINTS.customCheck.path, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    runDrDrill: (data?: DrDrillRequestDto) =>
      request<DRDrillResultDto>(BACKUPS_ENDPOINTS.drDrill.path, {
        method: 'POST',
        body: JSON.stringify(data || {}),
      }),
    restore: (data: PITRRestoreRequestDto) =>
      request<PITRRestoreResponseDto>(BACKUPS_ENDPOINTS.restore.path, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    stop: (jobId: string) =>
      request<StopBackupResponseDto>(BACKUPS_ENDPOINTS.stop(jobId).path, {
        method: 'POST',
      }),
    getDownloadUrl: (id: string, expiresIn?: number) =>
      request<BackupDownloadUrlResponseDto>(
        BACKUPS_ENDPOINTS.downloadUrl(id, expiresIn).path
      ),
    getStreamUrl: (jobId: string) => `${getBaseUrl()}${BACKUPS_ENDPOINTS.stream(jobId).path}`,
  };
}
