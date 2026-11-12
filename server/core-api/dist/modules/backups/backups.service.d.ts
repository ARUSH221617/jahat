import { CustomAdvancedCheckOptions, BackupTelemetry, BackupJob, DRDrillResult, PreflightReport, CustomCheckResponse, CategorizedTablesResponse, BackupStreamProgressEvent } from './backups.dto.js';
export declare class BackupsService {
    private static instance;
    private jobEmitter;
    private jobs;
    private jobEvents;
    private lastDrillResult;
    static getInstance(): BackupsService;
    /**
     * Introspect and categorize Prisma models into structured domains
     */
    getCategorizedTables(): Promise<CategorizedTablesResponse>;
    /**
     * Calculate live backup health, RPO/RTO SLAs, and 3-2-1-1-0 compliance
     */
    getTelemetry(): Promise<BackupTelemetry>;
    /**
     * Pre-flight diagnostic check: validates disk space, S3 endpoint, and WAL queue
     */
    runPreflightDiagnostic(): Promise<PreflightReport>;
    /**
     * Execute custom selective backup with table filters and pgvector index bypass
     */
    startCustomBackupJob(options: CustomAdvancedCheckOptions): Promise<CustomCheckResponse>;
    private executeBackupPipeline;
    /**
     * Run automated synthetic DR restore drill in an ephemeral container/sandbox
     */
    runDrDrill(drillType?: 'SYNTHETIC_RESTORE' | 'KEY_CONTINUITY' | 'TABLE_DROP_PITR'): Promise<DRDrillResult>;
    /**
     * Subscribe to live SSE progress events for a given backup job or drill
     */
    subscribeJobStream(jobId: string, onEvent: (event: BackupStreamProgressEvent) => void, onClose: () => void): () => void;
    getJob(jobId: string): BackupJob | undefined;
}
