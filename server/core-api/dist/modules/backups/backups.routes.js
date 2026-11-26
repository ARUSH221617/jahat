import { BackupsService } from './backups.service.js';
import { TelemetryResponseSchema, TablesResponseSchema, CustomCheckBodySchema, CustomCheckResponseSchema, DrDrillBodySchema, DrDrillResponseSchema, BackupsListResponseSchema, CreateBackupBodySchema, CreateBackupResponseSchema, RestoreBodySchema, RestoreResponseSchema, MilestonesResponseSchema, } from './backups.dto.js';
import { authenticate, requireAnyPermission } from '../../middleware/auth.js';
export const backupsRoutes = async (fastify) => {
    const backupsService = BackupsService.getInstance();
    /**
     * GET /api/v1/admin/backups
     * Returns list of all backups and recent DR drills with setting persistence.
     */
    fastify.get('/', {
        preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'List recent backups and disaster recovery drills',
            response: {
                200: BackupsListResponseSchema,
            },
        },
    }, async (_request, reply) => {
        const data = await backupsService.getAllBackupsAndDrills();
        return reply.status(200).send({ success: true, ...data });
    });
    /**
     * POST /api/v1/admin/backups
     * Trigger standard backup job (FULL, DIFF, INCR).
     */
    fastify.post('/', {
        preHandler: [authenticate, requireAnyPermission('backups.create', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Trigger standard database backup job',
            body: CreateBackupBodySchema,
            response: {
                201: CreateBackupResponseSchema,
            },
        },
    }, async (request, reply) => {
        const body = request.body || {};
        const job = await backupsService.createStandardBackup(body);
        return reply.status(201).send({
            success: true,
            job,
            message: 'عملیات پشتیبان‌گیری استاندارد با موفقیت ثبت شد',
        });
    });
    /**
     * POST /api/v1/admin/backups/restore
     * Trigger PITR restore with dual-admin and OTP token assertions.
     */
    fastify.post('/restore', {
        preHandler: [authenticate, requireAnyPermission('backups.restore', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Execute point-in-time recovery with two-man rule validation',
            body: RestoreBodySchema,
            response: {
                200: RestoreResponseSchema,
            },
        },
    }, async (request, reply) => {
        try {
            const result = await backupsService.executeRestore(request.body, request.authUser);
            return reply.status(200).send(result);
        }
        catch (err) {
            return reply.status(400).send({
                success: false,
                error: err.message || 'خطا در اعتبارسنجی بازیابی',
            });
        }
    });
    /**
     * POST /api/v1/admin/backups/:jobId/stop
     * Stop an active backup or drill job.
     */
    fastify.post('/:jobId/stop', {
        preHandler: [authenticate, requireAnyPermission('backups.create', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Stop an active backup or drill job',
            params: {
                type: 'object',
                required: ['jobId'],
                properties: {
                    jobId: { type: 'string' },
                },
            },
            response: {
                200: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean' },
                        message: { type: 'string' },
                    },
                },
            },
        },
    }, async (request, reply) => {
        const { jobId } = request.params;
        const stopped = await backupsService.stopBackupJob(jobId);
        return reply.status(200).send({
            success: true,
            message: stopped
                ? `عملیات پشتیبان‌گیری ${jobId} با موفقیت متوقف شد`
                : `شناسه عملیات ${jobId} یافت نشد یا پیش‌تر پایان یافته است`,
        });
    });
    /**
     * GET /api/v1/admin/backups/telemetry
     * Returns live RPO/RTO metrics, 3-2-1-1-0 compliance status, and storage breakdown.
     */
    fastify.get('/telemetry', {
        preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Get live backup health, RPO/RTO metrics and compliance',
            response: {
                200: TelemetryResponseSchema,
            },
        },
    }, async (_request, reply) => {
        const telemetry = await backupsService.getTelemetry();
        return reply.status(200).send(telemetry);
    });
    /**
     * GET /api/v1/admin/backups/tables
     * Returns the list of all database tables grouped by category for the Custom Advanced Check drawer.
     */
    fastify.get('/tables', {
        preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Get database tables categorized for custom selective backup',
            response: {
                200: TablesResponseSchema,
            },
        },
    }, async (_request, reply) => {
        const tables = await backupsService.getCategorizedTables();
        return reply.status(200).send(tables);
    });
    /**
     * GET /api/v1/admin/backups/milestones
     * Returns real academic and database milestones for PITR scrubber timeline.
     */
    fastify.get('/milestones', {
        preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Get real academic and database milestones for PITR scrubber',
            response: {
                200: MilestonesResponseSchema,
            },
        },
    }, async (_request, reply) => {
        const data = await backupsService.getAcademicMilestones();
        return reply.status(200).send(data);
    });
    /**
     * POST /api/v1/admin/backups/custom-check
     * Executes pre-flight consistency checks and starts a selective custom backup.
     */
    fastify.post('/custom-check', {
        preHandler: [authenticate, requireAnyPermission('backups.create', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Run pre-flight consistency checks and start custom selective backup',
            body: CustomCheckBodySchema,
            response: {
                202: CustomCheckResponseSchema,
            },
        },
    }, async (request, reply) => {
        const body = request.body || {};
        const result = await backupsService.startCustomBackupJob({
            scope: body.scope || 'SELECTIVE',
            includedTables: body.includedTables || [],
            excludedTables: body.excludedTables || [],
            excludeVectorIndexes: body.excludeVectorIndexes ?? true,
            mediaPaths: {
                includeRawMasters: body.mediaPaths?.includeRawMasters ?? false,
                includeHlsSegments: body.mediaPaths?.includeHlsSegments ?? false,
                includeExamSubmissions: body.mediaPaths?.includeExamSubmissions ?? true,
                includeAvatars: body.mediaPaths?.includeAvatars ?? true,
            },
            compressionLevel: body.compressionLevel || 6,
            runPreflightCheck: body.runPreflightCheck ?? true,
        });
        return reply.status(202).send(result);
    });
    /**
     * POST /api/v1/admin/backups/dr-drill
     * Triggers an automated non-destructive synthetic sandbox restore drill.
     */
    fastify.post('/dr-drill', {
        preHandler: [authenticate, requireAnyPermission('backups.drill', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Trigger automated non-destructive synthetic sandbox restore drill',
            body: DrDrillBodySchema,
            response: {
                200: DrDrillResponseSchema,
            },
        },
    }, async (request, reply) => {
        const { drillType } = request.body || {};
        const result = await backupsService.runDrDrill(drillType || 'SYNTHETIC_RESTORE');
        return reply.status(200).send(result);
    });
    /**
     * GET /api/v1/admin/backups/stream/:jobId
     * SSE stream for live backup or drill execution progress.
     */
    fastify.get('/stream/:jobId', {
        preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
        schema: {
            tags: ['Backups'],
            summary: 'Server-Sent Events (SSE) progress stream for backup or drill job',
            params: {
                type: 'object',
                required: ['jobId'],
                properties: {
                    jobId: { type: 'string' },
                },
            },
        },
    }, async (request, reply) => {
        const { jobId } = request.params;
        reply.raw.setHeader('Content-Type', 'text/event-stream');
        reply.raw.setHeader('Cache-Control', 'no-cache, no-transform');
        reply.raw.setHeader('Connection', 'keep-alive');
        reply.raw.setHeader('X-Accel-Buffering', 'no');
        reply.raw.flushHeaders?.();
        reply.raw.write(`data: ${JSON.stringify({ type: 'CONNECTED', jobId })}\n\n`);
        const unsubscribe = backupsService.subscribeJobStream(jobId, (event) => {
            try {
                reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
            }
            catch {
                // Socket may have closed
            }
        }, () => {
            try {
                reply.raw.write(`data: ${JSON.stringify({ type: 'DONE', jobId })}\n\n`);
                reply.raw.end();
            }
            catch {
                // Already ended
            }
        });
        request.raw.on('close', () => {
            unsubscribe();
        });
    });
};
