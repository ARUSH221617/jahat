import { CustomAdvancedCheckOptions, BackupTelemetry, BackupJob, DRDrillResult, PreflightReport, CustomCheckResponse, CategorizedTablesResponse, BackupStreamProgressEvent, CreateBackupBodyType, RestoreBodyType, AcademicMarkerType } from './backups.dto.js';
export declare class BackupsService {
    private static instance;
    private jobEmitter;
    private jobs;
    private jobEvents;
    private lastDrillResult;
    static getInstance(): BackupsService;
    /**
     * Introspect and categorize Prisma models into structured domains with real live table counts & sizes
     */
    getCategorizedTables(): Promise<CategorizedTablesResponse>;
    /**
     * Calculate live backup health, RPO/RTO SLAs, and 3-2-1-1-0 compliance with real database metrics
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
    private pruneOldJobs;
    private static readonly INITIAL_SEED_JOBS;
    private static readonly INITIAL_SEED_DRILLS;
    /**
     * Retrieve all backup jobs and drill history, detecting real physical dumps on disk and persisted jobs
     */
    getAllBackupsAndDrills(): Promise<{
        backups: BackupJob[];
        drills: DRDrillResult[];
    }>;
    /**
     * Return real dynamic academic and database milestones for PITR scrubber
     */
    getAcademicMilestones(): Promise<{
        markers: AcademicMarkerType[];
        currentLsn: string;
    }>;
    /**
     * Create a standard FULL, DIFF, or INCR backup job and persist to storage
     */
    createStandardBackup(options: CreateBackupBodyType): Promise<BackupJob>;
    /**
     * Stop an active backup or drill job by id
     */
    stopBackupJob(jobId: string): Promise<boolean>;
    /**
     * Execute PITR recovery request with Two-Man Rule and OTP token assertions
     */
    executeRestore(body: RestoreBodyType, authUser?: {
        id?: string;
        role?: string;
    }): Promise<{
        success: boolean;
        message: string;
        jobId: string;
        targetTimestamp: string;
        targetLsn?: string;
        environment: string;
    }>;
}
