import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { BackupsService, BackupHttpError } from './backups.service.js';
import {
  TelemetryResponseSchema,
  TablesResponseSchema,
  CustomCheckBodySchema,
  CustomCheckResponseSchema,
  DrDrillBodySchema,
  DrDrillResponseSchema,
  CustomCheckBodyType,
  DrDrillBodyType,
  BackupsListResponseSchema,
  BackupJobResponseSchema,
  BackupDownloadUrlResponseSchema,
  CreateBackupBodySchema,
  CreateBackupResponseSchema,
  CreateBackupBodyType,
  RestoreBodySchema,
  RestoreResponseSchema,
  RestoreBodyType,
  MilestonesResponseSchema,
} from './backups.dto.js';
import { authenticate, requireAnyPermission, optionalAuthenticate } from '../../middleware/auth.js';

export const backupsRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  const backupsService = BackupsService.getInstance();

  /**
   * GET /api/v1/admin/backups
   * Returns list of all backups and recent DR drills with setting persistence.
   */
  fastify.get(
    '/',
    {
      preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'List recent backups and disaster recovery drills',
        response: {
          200: BackupsListResponseSchema,
        },
      },
    },
    async (_request, reply) => {
      const data = await backupsService.getAllBackupsAndDrills();
      return reply.status(200).send({ success: true, ...data });
    }
  );

  /**
   * POST /api/v1/admin/backups
   * Trigger standard backup job (FULL, DIFF, INCR).
   */
  fastify.post<{ Body: CreateBackupBodyType }>(
    '/',
    {
      preHandler: [authenticate, requireAnyPermission('backups.create', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Trigger standard database backup job',
        body: CreateBackupBodySchema,
        response: {
          201: CreateBackupResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const body = request.body || {};
      const job = await backupsService.createStandardBackup(body, request.authUser?.id);
      return reply.status(201).send({
        success: true,
        job,
        message: 'عملیات پشتیبان‌گیری استاندارد با موفقیت ثبت شد',
      });
    }
  );

  /**
   * POST /api/v1/admin/backups/restore
   * Trigger PITR restore with dual-admin and OTP token assertions.
   */
  fastify.post<{ Body: RestoreBodyType }>(
    '/restore',
    {
      preHandler: [authenticate, requireAnyPermission('backups.restore', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Execute point-in-time recovery with two-man rule validation',
        body: RestoreBodySchema,
        response: {
          200: RestoreResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await backupsService.executeRestore(request.body, request.authUser);
        return reply.status(200).send(result);
      } catch (err: any) {
        return reply.status(400).send({
          success: false,
          error: err.message || 'خطا در اعتبارسنجی بازیابی',
        });
      }
    }
  );

  /**
   * POST /api/v1/admin/backups/:jobId/stop
   * Stop an active backup or drill job.
   */
  fastify.post<{ Params: { jobId: string } }>(
    '/:jobId/stop',
    {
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
    },
    async (request, reply) => {
      try {
        const { jobId } = request.params;
        const result = await backupsService.stopBackupJob(jobId);
        if (!result.success) {
          return reply.status(409).send({
            success: false,
            error: result.message,
            message: result.message,
          });
        }
        return reply.status(200).send({
          success: true,
          message: result.message,
        });
      } catch (err: any) {
        if (err instanceof BackupHttpError) {
          return reply.status(err.statusCode).send({
            success: false,
            error: err.message,
          });
        }
        throw err;
      }
    }
  );

  /**
   * GET /api/v1/admin/backups/telemetry
   * Returns live RPO/RTO metrics, 3-2-1-1-0 compliance status, and storage breakdown.
   */
  fastify.get(
    '/telemetry',
    {
      preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Get live backup health, RPO/RTO metrics and compliance',
        response: {
          200: TelemetryResponseSchema,
        },
      },
    },
    async (_request, reply) => {
      const telemetry = await backupsService.getTelemetry();
      return reply.status(200).send(telemetry);
    }
  );

  /**
   * GET /api/v1/admin/backups/tables
   * Returns the list of all database tables grouped by category for the Custom Advanced Check drawer.
   */
  fastify.get(
    '/tables',
    {
      preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Get database tables categorized for custom selective backup',
        response: {
          200: TablesResponseSchema,
        },
      },
    },
    async (_request, reply) => {
      const tables = await backupsService.getCategorizedTables();
      return reply.status(200).send(tables);
    }
  );

  /**
   * GET /api/v1/admin/backups/milestones
   * Returns real academic and database milestones for PITR scrubber timeline.
   */
  fastify.get(
    '/milestones',
    {
      preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Get real academic and database milestones for PITR scrubber',
        response: {
          200: MilestonesResponseSchema,
        },
      },
    },
    async (_request, reply) => {
      const data = await backupsService.getAcademicMilestones();
      return reply.status(200).send(data);
    }
  );

  /**
   * POST /api/v1/admin/backups/custom-check
   * Executes pre-flight consistency checks and starts a selective custom backup.
   */
  fastify.post<{ Body: CustomCheckBodyType }>(
    '/custom-check',
    {
      preHandler: [authenticate, requireAnyPermission('backups.create', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Run pre-flight consistency checks and start custom selective backup',
        body: CustomCheckBodySchema,
        response: {
          202: CustomCheckResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const body = request.body || {};
      const result = await backupsService.startCustomBackupJob(
        {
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
          label: body.label,
          note: body.note,
        },
        request.authUser?.id
      );

      return reply.status(202).send(result);
    }
  );

  /**
   * POST /api/v1/admin/backups/dr-drill
   * Triggers an automated non-destructive synthetic sandbox restore drill.
   */
  fastify.post<{ Body: DrDrillBodyType }>(
    '/dr-drill',
    {
      preHandler: [authenticate, requireAnyPermission('backups.drill', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Trigger automated non-destructive synthetic sandbox restore drill',
        body: DrDrillBodySchema,
        response: {
          200: DrDrillResponseSchema,
        },
      },
    },
    async (request, reply) => {
      const { drillType } = request.body || {};
      const result = await backupsService.runDrDrill(drillType || 'SYNTHETIC_RESTORE');
      return reply.status(200).send(result);
    }
  );

  /**
   * GET /api/v1/admin/backups/stream/:jobId
   * SSE stream for live backup or drill execution progress.
   */
  fastify.get<{ Params: { jobId: string } }>(
    '/stream/:jobId',
    {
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
    },
    async (request, reply) => {
      const { jobId } = request.params;

      reply.raw.setHeader('Content-Type', 'text/event-stream');
      reply.raw.setHeader('Cache-Control', 'no-cache, no-transform');
      reply.raw.setHeader('Connection', 'keep-alive');
      reply.raw.setHeader('X-Accel-Buffering', 'no');
      reply.raw.flushHeaders?.();

      reply.raw.write(`data: ${JSON.stringify({ type: 'CONNECTED', jobId })}\n\n`);

      const unsubscribe = backupsService.subscribeJobStream(
        jobId,
        (event) => {
          try {
            reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
          } catch {
            // Socket may have closed
          }
        },
        () => {
          try {
            reply.raw.write(`data: ${JSON.stringify({ type: 'DONE', jobId })}\n\n`);
            reply.raw.end();
          } catch {
            // Already ended
          }
        }
      );

      request.raw.on('close', () => {
        unsubscribe();
      });
    }
  );

  /**
   * GET /api/v1/admin/backups/:id
   * Fetch persisted BackupJob status & metadata from PostgreSQL.
   */
  fastify.get<{ Params: { id: string } }>(
    '/:id',
    {
      preHandler: [authenticate, requireAnyPermission('backups.view', 'settings.access')],
      schema: {
        tags: ['Backups'],
        summary: 'Get persisted backup job details by ID',
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
          },
        },
        response: {
          200: BackupJobResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const job = await backupsService.getJob(request.params.id);
        return reply.status(200).send({
          success: true,
          job,
        });
      } catch (err: any) {
        if (err instanceof BackupHttpError) {
          return reply.status(err.statusCode).send({
            success: false,
            error: err.message,
          });
        }
        throw err;
      }
    }
  );

  /**
   * GET /api/v1/admin/backups/:id/download-url
   * Generates a short-lived presigned S3/MinIO URL for a COMPLETED physical backup.
   */
  fastify.get<{ Params: { id: string }; Querystring: { expiresIn?: number } }>(
    '/:id/download-url',
    {
      preHandler: [
        authenticate,
        requireAnyPermission('backups.restore', 'backups.create', 'settings.access'),
      ],
      schema: {
        tags: ['Backups'],
        summary: 'Generate presigned S3/MinIO download URL for a completed backup',
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
          },
        },
        response: {
          200: BackupDownloadUrlResponseSchema,
        },
      },
    },
    async (request, reply) => {
      try {
        const clientHost =
          (request.headers['x-forwarded-host'] as string) || request.headers.host || null;
        const expiresIn = Math.min(900, Math.max(60, Number(request.query?.expiresIn) || 300));
        const result = await backupsService.getBackupDownloadUrl(
          request.params.id,
          clientHost,
          expiresIn
        );
        return reply.status(200).send(result);
      } catch (err: any) {
        if (err instanceof BackupHttpError) {
          return reply.status(err.statusCode).send({
            success: false,
            error: err.message,
          });
        }
        throw err;
      }
    }
  );

  /**
   * GET /api/v1/admin/backups/:id/download
   * Streams the physical `.sql.gz` archive directly from S3/MinIO with explicit 404/409 errors.
   */
  fastify.get<{ Params: { id: string } }>(
    '/:id/download',
    {
      preHandler: [
        authenticate,
        requireAnyPermission('backups.restore', 'backups.create', 'settings.access'),
      ],
      schema: {
        tags: ['Backups'],
        summary: 'Stream physical .sql.gz backup archive from S3/MinIO',
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string' },
          },
        },
      },
    },
    async (request, reply) => {
      try {
        const result = await backupsService.getBackupDownloadStream(request.params.id);
        reply.header('Content-Type', result.contentType || 'application/gzip');
        reply.header(
          'Content-Disposition',
          `attachment; filename="${result.filename}"`
        );
        if (result.contentLength) {
          reply.header('Content-Length', String(result.contentLength));
        }
        reply.header('Cache-Control', 'no-store, no-cache, must-revalidate');
        return reply.send(result.stream);
      } catch (err: any) {
        if (err instanceof BackupHttpError) {
          return reply.status(err.statusCode).send({
            success: false,
            error: err.message,
          });
        }
        throw err;
      }
    }
  );
};
