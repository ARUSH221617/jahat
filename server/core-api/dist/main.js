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
import { startTelegramBot } from './modules/auth/telegram.bot.js';
export async function buildApp() {
    const fastify = Fastify({
        logger: process.env.NODE_ENV !== 'test',
    });
    await fastify.register(cors, {
        origin: true,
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
    // Catch-all parser for missing or non-standard Content-Type headers
    fastify.addContentTypeParser('*', (request, payload, done) => {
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
            }
            catch {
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
    // Serve uploaded images (e.g. avatars) under /api/v1/images/* and /images/*
    const serveImageHandler = async (request, reply) => {
        const rawPath = request.params['*'] || '';
        const cleanFilename = path.basename(rawPath);
        if (!cleanFilename) {
            return reply.status(404).send({ error: 'Image not found' });
        }
        const candidatePaths = [
            path.resolve(process.cwd(), 'uploads/avatars', cleanFilename),
            path.resolve(process.cwd(), 'uploads', cleanFilename),
            path.resolve(process.cwd(), 'public/images', cleanFilename),
            path.resolve(process.cwd(), '../../apps/web/public/images', cleanFilename),
            path.resolve(process.cwd(), '../../public/images', cleanFilename),
        ];
        for (const p of candidatePaths) {
            if (fs.existsSync(p)) {
                const ext = path.extname(cleanFilename).toLowerCase();
                const mimeMap = {
                    '.jpg': 'image/jpeg',
                    '.jpeg': 'image/jpeg',
                    '.png': 'image/png',
                    '.webp': 'image/webp',
                    '.gif': 'image/gif',
                    '.svg': 'image/svg+xml',
                };
                reply.type(mimeMap[ext] || 'image/jpeg');
                return fs.createReadStream(p);
            }
        }
        return reply.status(404).send({ error: 'Image not found' });
    };
    fastify.get('/api/v1/images/*', serveImageHandler);
    fastify.get('/images/*', serveImageHandler);
    fastify.get('/openapi.json', async (request, reply) => {
        try {
            const openapiPath = new URL('../../../packages/api-contracts/openapi.json', import.meta.url);
            if (fs.existsSync(openapiPath)) {
                const content = fs.readFileSync(openapiPath, 'utf-8');
                reply.header('Content-Type', 'application/json');
                return JSON.parse(content);
            }
        }
        catch {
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
        // Start Telegram bot instance in background if token is set
        if (process.env.TELEGRAM_BOT_TOKEN) {
            startTelegramBot().catch((e) => console.error("Telegram bot start error:", e));
        }
    }
    catch (err) {
        console.error(err);
        process.exit(1);
    }
};
if (process.env.NODE_ENV !== 'test' && !process.env.GENERATE_OPENAPI) {
    start();
}
