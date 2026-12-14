import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  computeBiomeScore,
  runBiomeArchitectAgent,
  type BiomeAgentEvent,
} from '../../agents/biome-architect/runner.js';
import {
  renderPreviewTool,
  saveBiomeArtifactTool,
  testCorridorReadabilityTool,
  testDarkAndTintTool,
  testSeamlessEdgesTool,
  validateSvgTool,
} from '../../agents/biome-architect/tools.js';

const generateSchema = z.object({
  prompt: z.string().min(3).max(4000),
  courseId: z.string().optional(),
  chapterId: z.string().optional(),
  courseTitle: z.string().optional(),
  chapterTitle: z.string().optional(),
  mood: z.string().optional(),
  stylePreset: z.string().optional(),
  tintColor: z.string().optional(),
  tintOpacity: z.number().min(0).max(0.14).optional(),
  model: z.string().optional(),
  maxIterations: z.number().int().min(1).max(5).optional(),
});

const editSchema = generateSchema.extend({
  svg: z.string().min(1),
  darkSvg: z.string().optional(),
});

const validateSchema = z.object({
  svg: z.string().min(1),
  darkSvg: z.string().optional(),
  tintColor: z.string().optional(),
  tintOpacity: z.number().min(0).max(0.14).optional(),
  includePreview: z.boolean().optional().default(true),
  isDark: z.boolean().optional().default(false),
});

const saveSchema = z.object({
  svg: z.string().min(1),
  darkSvg: z.string().optional(),
  metadata: z.object({
    userId: z.string().min(1),
    courseId: z.string().min(1),
    chapterId: z.string().optional(),
    prompt: z.string().optional(),
    tintColor: z.string().optional(),
    tintOpacity: z.number().min(0).max(0.14).optional(),
  }),
});

function setupSseHeaders(reply: any) {
  reply.raw.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  reply.raw.setHeader('Transfer-Encoding', 'chunked');
  reply.raw.setHeader('Cache-Control', 'no-cache, no-transform');
  reply.raw.setHeader('Connection', 'keep-alive');
  reply.raw.flushHeaders?.();
}

function writeSseEvent(reply: any, event: BiomeAgentEvent) {
  if (reply.raw.writableEnded) return;
  reply.raw.write(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
}

export const biomeAgentRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // POST /ai/v1/biome-agent/generate (SSE)
  fastify.post('/generate', async (request, reply) => {
    const parsed = generateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid biome generate request',
        details: parsed.error.flatten(),
      });
    }

    setupSseHeaders(reply);

    try {
      await runBiomeArchitectAgent({
        mode: 'generate',
        ...parsed.data,
        onEvent: (evt) => writeSseEvent(reply, evt),
      });
    } catch (err: unknown) {
      request.log.error({ err }, 'Biome agent generate failed');
      const message = err instanceof Error ? err.message : 'Biome generation failed';
      writeSseEvent(reply, { type: 'error', data: { error: message } });
    } finally {
      if (!reply.raw.writableEnded) {
        reply.raw.end();
      }
    }
  });

  // POST /ai/v1/biome-agent/edit (SSE)
  fastify.post('/edit', async (request, reply) => {
    const parsed = editSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid biome edit request',
        details: parsed.error.flatten(),
      });
    }

    setupSseHeaders(reply);

    try {
      const { svg, darkSvg, ...rest } = parsed.data;
      await runBiomeArchitectAgent({
        mode: 'edit',
        ...rest,
        existingSvg: svg,
        existingDarkSvg: darkSvg,
        onEvent: (evt) => writeSseEvent(reply, evt),
      });
    } catch (err: unknown) {
      request.log.error({ err }, 'Biome agent edit failed');
      const message = err instanceof Error ? err.message : 'Biome edit failed';
      writeSseEvent(reply, { type: 'error', data: { error: message } });
    } finally {
      if (!reply.raw.writableEnded) {
        reply.raw.end();
      }
    }
  });

  // POST /ai/v1/biome-agent/validate (JSON)
  fastify.post('/validate', async (request, reply) => {
    const parsed = validateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid biome validate request',
        details: parsed.error.flatten(),
      });
    }

    const { svg, darkSvg, tintColor, tintOpacity, includePreview, isDark } = parsed.data;

    try {
      const lightVal = validateSvgTool({ svg });
      const darkVal = darkSvg?.trim() ? validateSvgTool({ svg: darkSvg }) : lightVal;

      const lightSeam = lightVal.valid
        ? await testSeamlessEdgesTool({ svg: lightVal.sanitizedSvg })
        : { pass: false, meanDelta: 255, maxDelta: 255, worstYSegments: [] };

      const darkSeam =
        darkSvg?.trim() && darkVal.valid
          ? await testSeamlessEdgesTool({ svg: darkVal.sanitizedSvg })
          : lightSeam;

      const lightCorridor = lightVal.valid
        ? await testCorridorReadabilityTool({ svg: lightVal.sanitizedSvg, isDark: false })
        : {
            pass: false,
            corridorClutterScore: 100,
            hudClutterScore: 100,
            avgLuminance: 0,
            recommendations: ['Fix SVG validation errors before testing readability.'],
          };

      const darkCorridor =
        darkSvg?.trim() && darkVal.valid
          ? await testCorridorReadabilityTool({ svg: darkVal.sanitizedSvg, isDark: true })
          : lightCorridor;

      const darkAndTint = lightVal.valid
        ? await testDarkAndTintTool({
            svg: lightVal.sanitizedSvg,
            darkSvg: darkSvg?.trim() && darkVal.valid ? darkVal.sanitizedSvg : undefined,
            tintColor,
            tintOpacity,
          })
        : { pass: false, contrastNotes: ['Light SVG is invalid.'] };

      const score = computeBiomeScore({
        lightVal,
        darkVal,
        lightSeam,
        darkSeam,
        lightCorridor,
        darkCorridor,
        darkAndTint,
      });

      let preview = null;
      if (includePreview) {
        const activeSvgValid = isDark && darkSvg?.trim() ? darkVal.valid : lightVal.valid;
        if (activeSvgValid) {
          preview = await renderPreviewTool({
            svg: lightVal.sanitizedSvg,
            darkSvg: darkSvg?.trim() && darkVal.valid ? darkVal.sanitizedSvg : undefined,
            mode: 'overlay',
            tintColor,
            tintOpacity,
            isDark,
          });
        }
      }

      return reply.status(200).send({
        valid: lightVal.valid && darkVal.valid,
        score,
        sanitizedSvg: lightVal.sanitizedSvg,
        sanitizedDarkSvg: darkSvg?.trim() ? darkVal.sanitizedSvg : null,
        errors: lightVal.errors,
        warnings: lightVal.warnings,
        stats: lightVal.stats,
        seam: lightSeam,
        corridor: lightCorridor,
        darkAndTint,
        darkValidation: darkSvg?.trim()
          ? {
              valid: darkVal.valid,
              errors: darkVal.errors,
              warnings: darkVal.warnings,
              stats: darkVal.stats,
            }
          : null,
        darkSeam: darkSvg?.trim() ? darkSeam : null,
        darkCorridor: darkSvg?.trim() ? darkCorridor : null,
        preview,
      });
    } catch (err: unknown) {
      request.log.error({ err }, 'Biome validate failed');
      const message = err instanceof Error ? err.message : 'Validation failed';
      return reply.status(500).send({ error: message });
    }
  });

  // POST /ai/v1/biome-agent/save (JSON)
  fastify.post('/save', async (request, reply) => {
    const parsed = saveSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid biome save request',
        details: parsed.error.flatten(),
      });
    }

    try {
      const result = await saveBiomeArtifactTool(parsed.data);
      return reply.status(200).send(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save biome artifact';
      const isConfigError = message.includes('S3 storage is not configured');
      const isValidationError = message.includes('Cannot save invalid');
      const status = isValidationError ? 400 : isConfigError ? 503 : 500;
      request.log.error({ err }, 'Biome save failed');
      return reply.status(status).send({ error: message });
    }
  });
};
