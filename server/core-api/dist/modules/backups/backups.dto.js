import { Type } from '@sinclair/typebox';
export var TableCategory;
(function (TableCategory) {
    TableCategory["IDENTITY"] = "IDENTITY";
    TableCategory["CURRICULUM"] = "CURRICULUM";
    TableCategory["EXAMS"] = "EXAMS";
    TableCategory["FINANCE"] = "FINANCE";
    TableCategory["AI_VECTOR"] = "AI_VECTOR";
    TableCategory["MEDIA"] = "MEDIA";
    TableCategory["AUDITING"] = "AUDITING";
})(TableCategory || (TableCategory = {}));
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
});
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
export const DrDrillBodySchema = Type.Object({
    drillType: Type.Optional(Type.Union([
        Type.Literal('SYNTHETIC_RESTORE'),
        Type.Literal('KEY_CONTINUITY'),
        Type.Literal('TABLE_DROP_PITR'),
    ], { default: 'SYNTHETIC_RESTORE' })),
    targetTimestamp: Type.Optional(Type.String()),
});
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
});
export const BackupsListResponseSchema = Type.Object({
    success: Type.Boolean(),
    backups: Type.Array(BackupJobSchema),
    drills: Type.Array(DrDrillResponseSchema),
});
export const CreateBackupBodySchema = Type.Object({
    type: Type.Optional(Type.Union([
        Type.Literal('FULL'),
        Type.Literal('DIFF'),
        Type.Literal('INCR'),
    ], { default: 'FULL' })),
    tablesIncluded: Type.Optional(Type.Array(Type.String())),
    note: Type.Optional(Type.String()),
});
export const CreateBackupResponseSchema = Type.Object({
    success: Type.Boolean(),
    job: BackupJobSchema,
    message: Type.Optional(Type.String()),
});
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
export const RestoreResponseSchema = Type.Object({
    success: Type.Boolean(),
    message: Type.String(),
    jobId: Type.String(),
    targetTimestamp: Type.String(),
    targetLsn: Type.Optional(Type.String()),
    environment: Type.String(),
});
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
export const MilestonesResponseSchema = Type.Object({
    markers: Type.Array(AcademicMarkerSchema),
    currentLsn: Type.String(),
});
