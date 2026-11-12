# Data Model: Backup, DR & Custom Advanced Check System (`data-model.md`)

**Branch**: `003-backup-and-dr-system` | **Spec**: [spec.md](./spec.md)

---

## 1. Data Structures & TypeScript Entities

### 1.1. Table Categories & Selective Scope
```typescript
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
```

### 1.2. Telemetry & SLA State
```typescript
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
```

### 1.3. Backup Job & DR Drill Results
```typescript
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
  status: "PASSED" | "FAILED";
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
```
