import { Redis } from 'ioredis';
const rawRedisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const redisUrl = rawRedisUrl.replace('//localhost:', '//127.0.0.1:');
const globalForRedis = globalThis;
export const redis = globalForRedis.coreRedisClient ??
    new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        lazyConnect: true,
    });
if (process.env.NODE_ENV !== 'production') {
    globalForRedis.coreRedisClient = redis;
}
// Socket drop protection mandated by Constitution Principle IV & Security Guidelines
redis.on('error', (err) => {
    console.warn('[CoreAPI Redis Error]:', err?.message || err);
});
// Helper for connection config to be shared with BullMQ queues
export function getRedisConnectionConfig() {
    try {
        const parsed = new URL(redisUrl);
        return {
            host: parsed.hostname || '127.0.0.1',
            port: parseInt(parsed.port || '6379', 10),
            username: parsed.username || undefined,
            password: parsed.password || undefined,
            tls: parsed.protocol === 'rediss:' ? {} : undefined,
        };
    }
    catch {
        return { host: '127.0.0.1', port: 6379 };
    }
}
