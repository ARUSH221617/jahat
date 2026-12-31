import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';

import { authRoutes } from './modules/auth/auth.routes.js';
import { userRoutes } from './modules/users/users.routes.js';
import { courseRoutes } from './modules/courses/courses.routes.js';
import { roadmapRoutes } from './modules/roadmaps/roadmaps.routes.js';
import { examRoutes } from './modules/exams/exams.routes.js';
import { postRoutes } from './modules/posts/posts.routes.js';
import { mediaRoutes } from './modules/media/media.routes.js';
import { analyticsRoutes } from './modules/analytics/analytics.routes.js';
import { notificationsRoutes } from './modules/notifications/notifications.routes.js';
import { settingsRoutes } from './modules/settings/settings.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { remedialRoutes } from './modules/remedial/remedial.routes.js';
import { chatRoutes } from './modules/chat/chat.routes.js';
import { gamificationRoutes } from './modules/gamification/gamification.routes.js';
import { syncRoutes } from './modules/sync/sync.routes.js';
import { lessonRoutes } from './modules/lessons/lessons.routes.js';
import { orderRoutes } from './modules/orders/orders.routes.js';
import { commentRoutes } from './modules/comments/comments.routes.js';
import { learningRoutes } from './modules/learning/learning.routes.js';
import { permissionRoutes } from './modules/permissions/permissions.routes.js';
import { backupsRoutes } from './modules/backups/backups.routes.js';
import { aiRoutes } from './modules/ai/ai.routes.js';
import { BackupsService } from './modules/backups/backups.service.js';
import { startTelegramBot } from './modules/auth/telegram.bot.js';

export async function buildApp() {
  const fastify = Fastify({
    logger: process.env.NODE_ENV !== 'test',
  });

  const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await fastify.register(cors, {
    origin: (origin, cb) => {
      // Allow requests with no origin (mobile app, curl, server-to-server)
      if (!origin) {
        cb(null, true);
        return;
      }

      if (allowedOrigins.includes(origin)) {
        cb(null, true);
        return;
      }

      // In non-production, permit localhost and loopback origins
      if (process.env.NODE_ENV !== 'production') {
        if (
          /^https?:\/\/localhost(:\d+)?$/.test(origin) ||
          /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)
        ) {
          cb(null, true);
          return;
        }
      }

      cb(new Error('CORS origin not allowed'), false);
    },
    credentials: true,
  });

  await fastify.register(cookie);

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required');
  }

  await fastify.register(jwt, {
    secret: jwtSecret,
  });

  // Multipart parser for file/audio uploads
  await fastify.register(multipart, {
    attachFieldsToBody: 'keyValues',
    limits: {
      fileSize: 100 * 1024 * 1024,
    },
  });

  // Allow empty or whitespace-only bodies for application/json requests
  fastify.addContentTypeParser('application/json', { parseAs: 'string' }, (request, body: string, done) => {
    if (!body || !body.trim()) {
      done(null, {});
      return;
    }
    try {
      done(null, JSON.parse(body));
    } catch (err: any) {
      err.statusCode = 400;
      done(err, undefined);
    }
  });

  // Catch-all parser for missing or non-standard Content-Type headers
  fastify.addContentTypeParser('*', (request, payload, done) => {
    const contentType = (request.headers['content-type'] || '').toLowerCase();
    const isBinary =
      contentType.startsWith('audio/') ||
      contentType.startsWith('video/') ||
      contentType.startsWith('image/') ||
      contentType.startsWith('application/octet-stream');

    if (isBinary) {
      const chunks: Buffer[] = [];
      let totalBytes = 0;
      const MAX_BINARY_BYTES = 50 * 1024 * 1024; // 50MB
      let exceeded = false;

      payload.on('data', (chunk) => {
        if (exceeded) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_BINARY_BYTES) {
          exceeded = true;
          payload.destroy(new Error('Binary payload exceeds 50MB limit'));
          done(new Error('Binary payload exceeds 50MB limit'), null);
          return;
        }
        chunks.push(chunk);
      });
      payload.on('end', () => {
        if (!exceeded) {
          done(null, Buffer.concat(chunks));
        }
      });
      payload.on('error', (err) => {
        if (!exceeded) {
          done(err, null);
        }
      });
      return;
    }

    let data = '';
    payload.on('data', (chunk) => {
      data += chunk;
    });
    payload.on('end', () => {
      if (!data || !data.trim()) {
        done(null, {});
        return;
      }
      try {
        done(null, JSON.parse(data));
      } catch {
        done(null, data);
      }
    });
  });

  // Setup OpenAPI / Swagger specification
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: 'Jahat Core API',
        description: 'Authoritative backend REST API for Jahat Platform',
        version: '1.0.0',
      },
      servers: [
        {
          url: 'http://localhost:3001',
          description: 'Local Development Server',
        },
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
          internalKeyAuth: {
            type: 'apiKey',
            name: 'X-Internal-Service-Key',
            in: 'header',
          },
        },
      },
      tags: [
        { name: 'Auth', description: 'Authentication and OTP verification' },
        { name: 'Users', description: 'User accounts and RBAC' },
        { name: 'Courses', description: 'Courses, chapters, and curriculum builder' },
        { name: 'Exams', description: 'Quizzes, exams, and scoring' },
        { name: 'Posts', description: 'Blog posts and publishing lifecycle' },
        { name: 'Media', description: 'Media upload and transcoding metadata' },
        { name: 'Analytics', description: 'Progress tracking and dashboard metrics' },
        { name: 'Settings', description: 'System settings and gateway integrations' },
        { name: 'Health', description: 'Service health and readiness checks' },
        { name: 'Remedial', description: 'Remedial learning and weakness analysis' },
        { name: 'Chat', description: 'Chat rooms and messaging' },
        { name: 'Gamification', description: 'Gamification, skill tree, and pet companion' },
        { name: 'Sync', description: 'Offline mobile synchronization' },
        { name: 'Comments', description: 'Discussion, lesson Q&A, and review comments' },
        { name: 'Learning', description: 'Interactive checkpoints and student lesson notes' },
        { name: 'Permissions', description: 'Role permission matrix and effective capabilities' },
        { name: 'Backups', description: 'Enterprise Backup, Disaster Recovery & Chaos Studio' },
        { name: 'AI', description: 'On-device AI & TinyASR speech-to-text model manifest' },
      ],
    },
  });

  await fastify.register(swaggerUi, {
    routePrefix: '/docs',
    uiConfig: {
      docExpansion: 'list',
      deepLinking: false,
    },
  });

  // Register Module Routes under /api/v1
  await fastify.register(authRoutes, { prefix: '/api/v1/auth' });
  await fastify.register(userRoutes, { prefix: '/api/v1/users' });
  await fastify.register(courseRoutes, { prefix: '/api/v1/courses' });
  await fastify.register(roadmapRoutes, { prefix: '/api/v1/roadmaps' });
  await fastify.register(examRoutes, { prefix: '/api/v1/exams' });
  await fastify.register(postRoutes, { prefix: '/api/v1/posts' });
  await fastify.register(mediaRoutes, { prefix: '/api/v1/media' });
  await fastify.register(analyticsRoutes, { prefix: '/api/v1/analytics' });
  await fastify.register(notificationsRoutes, { prefix: '/api/v1/notifications' });
  await fastify.register(settingsRoutes, { prefix: '/api/v1/settings' });
  await fastify.register(healthRoutes, { prefix: '/api/v1/health' });
  await fastify.register(remedialRoutes, { prefix: '/api/v1/remedial' });
  await fastify.register(chatRoutes, { prefix: '/api/v1/chat' });
  await fastify.register(gamificationRoutes, { prefix: '/api/v1/gamification' });
  await fastify.register(syncRoutes, { prefix: '/api/v1/sync' });
  await fastify.register(lessonRoutes, { prefix: '/api/v1/lessons' });
  await fastify.register(lessonRoutes, { prefix: '/api/v1/progress' });
  await fastify.register(orderRoutes, { prefix: '/api/v1/orders' });
  await fastify.register(commentRoutes, { prefix: '/api/v1/comments' });
  await fastify.register(learningRoutes, { prefix: '/api/v1/learning' });
  await fastify.register(permissionRoutes, { prefix: '/api/v1/permissions' });
  await fastify.register(backupsRoutes, { prefix: '/api/v1/admin/backups' });
  await fastify.register(aiRoutes, { prefix: '/api/v1/ai' });

  // Serve uploaded images and audio under /api/v1/images/*, /images/*, /api/v1/audio/*, /audio/*
  const serveFileHandler = async (request: any, reply: any) => {
    const rawPath = (request.params as any)['*'] || '';
    const cleanFilename = path.basename(rawPath);
    if (!cleanFilename) {
      return reply.status(404).send({ error: 'File not found' });
    }

    const candidatePaths = [
      path.resolve(process.cwd(), 'uploads/images', cleanFilename),
      path.resolve(process.cwd(), 'uploads/chat', cleanFilename),
      path.resolve(process.cwd(), 'uploads/audio', cleanFilename),
      path.resolve(process.cwd(), 'uploads/avatars', cleanFilename),
      path.resolve(process.cwd(), 'uploads', cleanFilename),
      path.resolve(process.cwd(), 'public/audio', cleanFilename),
      path.resolve(process.cwd(), 'public/images', cleanFilename),
      path.resolve(process.cwd(), '../../apps/web/public/images', cleanFilename),
      path.resolve(process.cwd(), '../../public/images', cleanFilename),
    ];

    const baseName = path.parse(cleanFilename).name;
    const fallbackAudioExts = ['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.webm'];
    for (const altExt of fallbackAudioExts) {
      candidatePaths.push(path.resolve(process.cwd(), 'uploads/audio', `${baseName}${altExt}`));
      candidatePaths.push(path.resolve(process.cwd(), 'public/audio', `${baseName}${altExt}`));
    }

    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        const stat = fs.statSync(p);
        if (!stat.isFile()) continue;

        const ext = path.extname(p).toLowerCase();
        const mimeMap: Record<string, string> = {
          '.jpg': 'image/jpeg',
          '.jpeg': 'image/jpeg',
          '.png': 'image/png',
          '.webp': 'image/webp',
          '.gif': 'image/gif',
          '.svg': 'image/svg+xml',
          '.m4a': 'audio/mp4',
          '.mp3': 'audio/mpeg',
          '.wav': 'audio/wav',
          '.aac': 'audio/aac',
          '.ogg': 'audio/ogg',
          '.webm': 'video/webm',
          '.mp4': 'video/mp4',
          '.mov': 'video/quicktime',
          '.pdf': 'application/pdf',
          '.txt': 'text/plain; charset=utf-8',
          '.zip': 'application/zip',
        };
        const fileSize = stat.size;
        const isAudioAsset =
          p.includes(`${path.sep}audio${path.sep}`) ||
          cleanFilename.startsWith('voice_');
        let contentType =
          ext === '.webm' && isAudioAsset
            ? 'audio/webm'
            : mimeMap[ext] || 'application/octet-stream';
        if (isAudioAsset && fileSize >= 12) {
          try {
            const fd = fs.openSync(p, 'r');
            const head = Buffer.alloc(12);
            fs.readSync(fd, head, 0, 12, 0);
            fs.closeSync(fd);
            if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
              contentType = 'audio/webm';
            } else if (head.toString('ascii', 0, 4) === 'OggS') {
              contentType = 'audio/ogg';
            } else if (head.toString('ascii', 0, 4) === 'RIFF') {
              contentType = 'audio/wav';
            } else if (head.toString('ascii', 0, 3) === 'ID3' || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) {
              contentType = 'audio/mpeg';
            } else if (head.toString('ascii', 4, 8) === 'ftyp') {
              contentType = 'audio/mp4';
            }
          } catch {}
        }
        reply.header('Accept-Ranges', 'bytes');
        reply.header('X-Content-Type-Options', 'nosniff');

        if (ext === '.svg') {
          reply.header('Content-Security-Policy', "default-src 'none'; sandbox");
        }

        const range = request.headers.range;
        if (range && typeof range === 'string' && range.startsWith('bytes=')) {
          const parts = range.replace(/bytes=/, '').split('-');
          const start = parseInt(parts[0], 10);
          const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

          if (isNaN(start) || isNaN(end) || start < 0 || end < 0 || start >= fileSize || end >= fileSize || start > end) {
            reply.status(416).header('Content-Range', `bytes */${fileSize}`);
            return reply.send('');
          }

          const chunksize = end - start + 1;
          reply.status(206);
          reply.header('Content-Range', `bytes ${start}-${end}/${fileSize}`);
          reply.header('Content-Length', chunksize);
          reply.type(contentType);
          return fs.createReadStream(p, { start, end });
        }

        reply.header('Content-Length', fileSize);
        reply.type(contentType);
        return fs.createReadStream(p);
      }
    }

    return reply.status(404).send({ error: 'File not found' });
  };

  fastify.get('/api/v1/images/*', serveFileHandler);
  fastify.get('/images/*', serveFileHandler);
  fastify.get('/api/v1/audio/*', serveFileHandler);
  fastify.get('/audio/*', serveFileHandler);

  // Transparent reverse-proxy for media files (/api/media/*) to web media host (port 3000 / MAIN_SITE_URL)
  const proxyMediaHandler = async (request: any, reply: any) => {
    const rawParam = (request.params as any)['*'] || '';
    let decoded = rawParam;
    try {
      decoded = decodeURIComponent(rawParam);
    } catch {
      return reply.status(400).send({ error: 'Malformed path' });
    }

    if (decoded.includes('..') || decoded.includes('\\') || rawParam.includes('..') || rawParam.includes('\\')) {
      return reply.status(400).send({ error: 'Invalid path' });
    }

    const cleanPath = decoded.replace(/^\/+/, '');
    const isHls = request.routerPath?.includes('/hls/') || request.url?.includes('/media/hls/');
    const subPath = isHls && !cleanPath.startsWith('hls/') ? `hls/${cleanPath}` : cleanPath;

    const webOrigin = process.env.INTERNAL_WEB_URL || process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXTAUTH_URL || 'http://127.0.0.1:3000';
    const targetUrl = new URL(`/api/media/${subPath}`, webOrigin);

    if (!targetUrl.pathname.startsWith('/api/media/')) {
      return reply.status(400).send({ error: 'Invalid destination path' });
    }

    try {
      const headers: Record<string, string> = {
        'host': request.headers.host || '',
        'x-forwarded-host': (request.headers['x-forwarded-host'] as string) || request.headers.host || '',
        'x-forwarded-proto': (request.headers['x-forwarded-proto'] as string) || 'https',
        'x-forwarded-for': (request.headers['x-forwarded-for'] as string) || request.ip || '',
      };
      if (request.headers.range) {
        headers['range'] = request.headers.range;
      }
      if (request.headers.accept) {
        headers['accept'] = request.headers.accept;
      }
      const res = await fetch(targetUrl.toString(), { headers });
      reply.status(res.status);
      const hasEncoding = Boolean(res.headers.get('content-encoding'));
      res.headers.forEach((val: string, key: string) => {
        const lower = key.toLowerCase();
        if (['content-encoding', 'transfer-encoding', 'connection'].includes(lower)) {
          return;
        }
        if (lower === 'content-length' && hasEncoding) {
          return;
        }
        reply.header(key, val);
      });
      if (!res.body) {
        return reply.send();
      }
      const { Readable } = await import('node:stream');
      return reply.send(Readable.fromWeb(res.body as any));
    } catch (err: any) {
      request.log.error(`[MediaProxy] Error fetching ${targetUrl}: ${err.message}`);
      return reply.status(502).send({ error: 'Media proxy unreachable' });
    }
  };

  fastify.get('/api/media/*', proxyMediaHandler);
  fastify.get('/api/v1/media/hls/*', proxyMediaHandler);

  fastify.get('/openapi.json', async (request, reply) => {
    try {
      const openapiPath = new URL('../../../packages/api-contracts/openapi.json', import.meta.url);
      if (fs.existsSync(openapiPath)) {
        const content = fs.readFileSync(openapiPath, 'utf-8');
        reply.header('Content-Type', 'application/json');
        return JSON.parse(content);
      }
    } catch {
      // Fallback
    }
    return fastify.swagger();
  });

  return fastify;
}

const start = async () => {
  try {
    const app = await buildApp();
    const port = process.env.PORT ? parseInt(process.env.PORT) : 3001;
    const host = process.env.HOST || '0.0.0.0';
    await app.listen({ port, host });
    app.log.info(`Core API server listening at http://${host}:${port}`);
    app.log.info(`Swagger UI available at http://${host}:${port}/docs`);

    // Initialize BullMQ physical backup worker
    BackupsService.getInstance().initializeWorker();

    // Start Telegram bot instance in background if token is set
    if (process.env.TELEGRAM_BOT_TOKEN) {
      startTelegramBot().catch((e) => console.error("Telegram bot start error:", e));
    }
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

if (process.env.NODE_ENV !== 'test' && !process.env.GENERATE_OPENAPI) {
  start();
}
