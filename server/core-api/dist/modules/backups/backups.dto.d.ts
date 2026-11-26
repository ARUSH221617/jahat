import { Static } from '@sinclair/typebox';
export declare enum TableCategory {
    IDENTITY = "IDENTITY",// User, Device, Session, PushSubscription
    CURRICULUM = "CURRICULUM",// Course, Chapter, Lesson, Roadmap, RoadmapNode, LessonProgress
    EXAMS = "EXAMS",// Exam, Question, Submission, UserInVideoAnswer
    FINANCE = "FINANCE",// Order, OrderItem, Transaction, Coupon
    AI_VECTOR = "AI_VECTOR",// Document (pgvector), Chat, Message
    MEDIA = "MEDIA",// VideoAsset, MediaAction, VideoComment
    AUDITING = "AUDITING"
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
    compressionLevel: number;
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
export declare const TelemetryResponseSchema: import("@sinclair/typebox").TObject<{
    currentRpoSeconds: import("@sinclair/typebox").TNumber;
    rpoStatus: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"HEALTHY">, import("@sinclair/typebox").TLiteral<"DEGRADED">, import("@sinclair/typebox").TLiteral<"CRITICAL">]>;
    lastWalArchivedAt: import("@sinclair/typebox").TString;
    projectedRtoSeconds: import("@sinclair/typebox").TNumber;
    lastSuccessfulDrillAt: import("@sinclair/typebox").TString;
    compliance32110: import("@sinclair/typebox").TObject<{
        localNvme: import("@sinclair/typebox").TBoolean;
        standbyReplica: import("@sinclair/typebox").TBoolean;
        offsiteS3: import("@sinclair/typebox").TBoolean;
        immutableWorm: import("@sinclair/typebox").TBoolean;
        zeroErrorsDrill: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    }>;
    storageBreakdown: import("@sinclair/typebox").TObject<{
        relationalDbBytes: import("@sinclair/typebox").TNumber;
        vectorEmbeddingsBytes: import("@sinclair/typebox").TNumber;
        rawVideosBytes: import("@sinclair/typebox").TNumber;
        hlsSegmentsBytes: import("@sinclair/typebox").TNumber;
        examSubmissionsBytes: import("@sinclair/typebox").TNumber;
        totalBackupBytes: import("@sinclair/typebox").TNumber;
    }>;
}>;
export type TelemetryResponseType = Static<typeof TelemetryResponseSchema>;
export declare const TableItemSchema: import("@sinclair/typebox").TObject<{
    name: import("@sinclair/typebox").TString;
    estimatedRows: import("@sinclair/typebox").TNumber;
    sizeBytes: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TNumber>;
    hasVectorExtension: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    isPiiSensitive: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
}>;
export declare const CategorizedTableGroupSchema: import("@sinclair/typebox").TObject<{
    category: import("@sinclair/typebox").TString;
    labelFa: import("@sinclair/typebox").TString;
    tables: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TObject<{
        name: import("@sinclair/typebox").TString;
        estimatedRows: import("@sinclair/typebox").TNumber;
        sizeBytes: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TNumber>;
        hasVectorExtension: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
        isPiiSensitive: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    }>>;
}>;
export declare const TablesResponseSchema: import("@sinclair/typebox").TObject<{
    categories: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TObject<{
        category: import("@sinclair/typebox").TString;
        labelFa: import("@sinclair/typebox").TString;
        tables: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TObject<{
            name: import("@sinclair/typebox").TString;
            estimatedRows: import("@sinclair/typebox").TNumber;
            sizeBytes: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TNumber>;
            hasVectorExtension: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
            isPiiSensitive: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
        }>>;
    }>>;
}>;
export type TablesResponseType = Static<typeof TablesResponseSchema>;
export declare const MediaPathsOptionSchema: import("@sinclair/typebox").TObject<{
    includeRawMasters: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    includeHlsSegments: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    includeExamSubmissions: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    includeAvatars: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
}>;
export declare const CustomCheckBodySchema: import("@sinclair/typebox").TObject<{
    scope: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"FULL">, import("@sinclair/typebox").TLiteral<"SELECTIVE">]>>;
    includedTables: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>>;
    excludedTables: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>>;
    excludeVectorIndexes: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    mediaPaths: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TObject<{
        includeRawMasters: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
        includeHlsSegments: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
        includeExamSubmissions: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
        includeAvatars: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
    }>>;
    compressionLevel: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TInteger>;
    runPreflightCheck: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TBoolean>;
}>;
export type CustomCheckBodyType = Static<typeof CustomCheckBodySchema>;
export declare const PreflightReportSchema: import("@sinclair/typebox").TObject<{
    diskSpaceFreeBytes: import("@sinclair/typebox").TNumber;
    diskSpaceOk: import("@sinclair/typebox").TBoolean;
    walQueueBacklog: import("@sinclair/typebox").TNumber;
    walQueueOk: import("@sinclair/typebox").TBoolean;
    s3Writable: import("@sinclair/typebox").TBoolean;
}>;
export declare const CustomCheckResponseSchema: import("@sinclair/typebox").TObject<{
    jobId: import("@sinclair/typebox").TString;
    status: import("@sinclair/typebox").TString;
    preflightReport: import("@sinclair/typebox").TObject<{
        diskSpaceFreeBytes: import("@sinclair/typebox").TNumber;
        diskSpaceOk: import("@sinclair/typebox").TBoolean;
        walQueueBacklog: import("@sinclair/typebox").TNumber;
        walQueueOk: import("@sinclair/typebox").TBoolean;
        s3Writable: import("@sinclair/typebox").TBoolean;
    }>;
    streamUrl: import("@sinclair/typebox").TString;
}>;
export type CustomCheckResponseType = Static<typeof CustomCheckResponseSchema>;
export declare const DrDrillBodySchema: import("@sinclair/typebox").TObject<{
    drillType: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"SYNTHETIC_RESTORE">, import("@sinclair/typebox").TLiteral<"KEY_CONTINUITY">, import("@sinclair/typebox").TLiteral<"TABLE_DROP_PITR">]>>;
    targetTimestamp: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
}>;
export type DrDrillBodyType = Static<typeof DrDrillBodySchema>;
export declare const DrDrillResponseSchema: import("@sinclair/typebox").TObject<{
    drillId: import("@sinclair/typebox").TString;
    status: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"PASSED">, import("@sinclair/typebox").TLiteral<"FAILED">]>;
    rtoDurationSeconds: import("@sinclair/typebox").TNumber;
    assertionsPassed: import("@sinclair/typebox").TNumber;
    totalAssertions: import("@sinclair/typebox").TNumber;
    verifiedCounts: import("@sinclair/typebox").TObject<{
        users: import("@sinclair/typebox").TNumber;
        courses: import("@sinclair/typebox").TNumber;
        exams: import("@sinclair/typebox").TNumber;
        pgvectorSimilarityTest: import("@sinclair/typebox").TBoolean;
    }>;
    logs: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>>;
    certificateUrl: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
}>;
export type DrDrillResponseType = Static<typeof DrDrillResponseSchema>;
export declare const BackupJobSchema: import("@sinclair/typebox").TObject<{
    id: import("@sinclair/typebox").TString;
    type: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"FULL">, import("@sinclair/typebox").TLiteral<"DIFF">, import("@sinclair/typebox").TLiteral<"INCR">, import("@sinclair/typebox").TLiteral<"CUSTOM_SELECTIVE">]>;
    status: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"PENDING">, import("@sinclair/typebox").TLiteral<"RUNNING">, import("@sinclair/typebox").TLiteral<"COMPLETED">, import("@sinclair/typebox").TLiteral<"FAILED">]>;
    startedAt: import("@sinclair/typebox").TString;
    completedAt: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
    sizeBytes: import("@sinclair/typebox").TNumber;
    compressedBytes: import("@sinclair/typebox").TNumber;
    compressionRatio: import("@sinclair/typebox").TNumber;
    tablesIncluded: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>;
    walStartLsn: import("@sinclair/typebox").TString;
    walStopLsn: import("@sinclair/typebox").TString;
    s3Key: import("@sinclair/typebox").TString;
    checksum: import("@sinclair/typebox").TString;
    error: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
}>;
export type BackupJobType = Static<typeof BackupJobSchema>;
export declare const BackupsListResponseSchema: import("@sinclair/typebox").TObject<{
    success: import("@sinclair/typebox").TBoolean;
    backups: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TObject<{
        id: import("@sinclair/typebox").TString;
        type: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"FULL">, import("@sinclair/typebox").TLiteral<"DIFF">, import("@sinclair/typebox").TLiteral<"INCR">, import("@sinclair/typebox").TLiteral<"CUSTOM_SELECTIVE">]>;
        status: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"PENDING">, import("@sinclair/typebox").TLiteral<"RUNNING">, import("@sinclair/typebox").TLiteral<"COMPLETED">, import("@sinclair/typebox").TLiteral<"FAILED">]>;
        startedAt: import("@sinclair/typebox").TString;
        completedAt: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
        sizeBytes: import("@sinclair/typebox").TNumber;
        compressedBytes: import("@sinclair/typebox").TNumber;
        compressionRatio: import("@sinclair/typebox").TNumber;
        tablesIncluded: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>;
        walStartLsn: import("@sinclair/typebox").TString;
        walStopLsn: import("@sinclair/typebox").TString;
        s3Key: import("@sinclair/typebox").TString;
        checksum: import("@sinclair/typebox").TString;
        error: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
    }>>;
    drills: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TObject<{
        drillId: import("@sinclair/typebox").TString;
        status: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"PASSED">, import("@sinclair/typebox").TLiteral<"FAILED">]>;
        rtoDurationSeconds: import("@sinclair/typebox").TNumber;
        assertionsPassed: import("@sinclair/typebox").TNumber;
        totalAssertions: import("@sinclair/typebox").TNumber;
        verifiedCounts: import("@sinclair/typebox").TObject<{
            users: import("@sinclair/typebox").TNumber;
            courses: import("@sinclair/typebox").TNumber;
            exams: import("@sinclair/typebox").TNumber;
            pgvectorSimilarityTest: import("@sinclair/typebox").TBoolean;
        }>;
        logs: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>>;
        certificateUrl: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
    }>>;
}>;
export type BackupsListResponseType = Static<typeof BackupsListResponseSchema>;
export declare const CreateBackupBodySchema: import("@sinclair/typebox").TObject<{
    type: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"FULL">, import("@sinclair/typebox").TLiteral<"DIFF">, import("@sinclair/typebox").TLiteral<"INCR">]>>;
    tablesIncluded: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>>;
    note: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
}>;
export type CreateBackupBodyType = Static<typeof CreateBackupBodySchema>;
export declare const CreateBackupResponseSchema: import("@sinclair/typebox").TObject<{
    success: import("@sinclair/typebox").TBoolean;
    job: import("@sinclair/typebox").TObject<{
        id: import("@sinclair/typebox").TString;
        type: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"FULL">, import("@sinclair/typebox").TLiteral<"DIFF">, import("@sinclair/typebox").TLiteral<"INCR">, import("@sinclair/typebox").TLiteral<"CUSTOM_SELECTIVE">]>;
        status: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"PENDING">, import("@sinclair/typebox").TLiteral<"RUNNING">, import("@sinclair/typebox").TLiteral<"COMPLETED">, import("@sinclair/typebox").TLiteral<"FAILED">]>;
        startedAt: import("@sinclair/typebox").TString;
        completedAt: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
        sizeBytes: import("@sinclair/typebox").TNumber;
        compressedBytes: import("@sinclair/typebox").TNumber;
        compressionRatio: import("@sinclair/typebox").TNumber;
        tablesIncluded: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TString>;
        walStartLsn: import("@sinclair/typebox").TString;
        walStopLsn: import("@sinclair/typebox").TString;
        s3Key: import("@sinclair/typebox").TString;
        checksum: import("@sinclair/typebox").TString;
        error: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
    }>;
    message: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
}>;
export type CreateBackupResponseType = Static<typeof CreateBackupResponseSchema>;
export declare const RestoreBodySchema: import("@sinclair/typebox").TObject<{
    targetTimestamp: import("@sinclair/typebox").TString;
    targetLsn: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
    targetEnvironment: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"STAGING_SANDBOX">, import("@sinclair/typebox").TLiteral<"PRODUCTION_ROLLBACK">]>;
    confirmationPhrase: import("@sinclair/typebox").TString;
    dualAdminApprovalCode: import("@sinclair/typebox").TString;
    otpToken: import("@sinclair/typebox").TString;
}>;
export type RestoreBodyType = Static<typeof RestoreBodySchema>;
export declare const RestoreResponseSchema: import("@sinclair/typebox").TObject<{
    success: import("@sinclair/typebox").TBoolean;
    message: import("@sinclair/typebox").TString;
    jobId: import("@sinclair/typebox").TString;
    targetTimestamp: import("@sinclair/typebox").TString;
    targetLsn: import("@sinclair/typebox").TOptional<import("@sinclair/typebox").TString>;
    environment: import("@sinclair/typebox").TString;
}>;
export type RestoreResponseType = Static<typeof RestoreResponseSchema>;
export declare const AcademicMarkerSchema: import("@sinclair/typebox").TObject<{
    id: import("@sinclair/typebox").TString;
    titleFa: import("@sinclair/typebox").TString;
    type: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"EXAM">, import("@sinclair/typebox").TLiteral<"VIDEO_ENCODE">, import("@sinclair/typebox").TLiteral<"MIGRATION">, import("@sinclair/typebox").TLiteral<"BACKUP">]>;
    offsetHours: import("@sinclair/typebox").TNumber;
    lsn: import("@sinclair/typebox").TString;
}>;
export type AcademicMarkerType = Static<typeof AcademicMarkerSchema>;
export declare const MilestonesResponseSchema: import("@sinclair/typebox").TObject<{
    markers: import("@sinclair/typebox").TArray<import("@sinclair/typebox").TObject<{
        id: import("@sinclair/typebox").TString;
        titleFa: import("@sinclair/typebox").TString;
        type: import("@sinclair/typebox").TUnion<[import("@sinclair/typebox").TLiteral<"EXAM">, import("@sinclair/typebox").TLiteral<"VIDEO_ENCODE">, import("@sinclair/typebox").TLiteral<"MIGRATION">, import("@sinclair/typebox").TLiteral<"BACKUP">]>;
        offsetHours: import("@sinclair/typebox").TNumber;
        lsn: import("@sinclair/typebox").TString;
    }>>;
    currentLsn: import("@sinclair/typebox").TString;
}>;
export type MilestonesResponseType = Static<typeof MilestonesResponseSchema>;
