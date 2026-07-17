import { createClient } from "redis";
import { ConnectionOptions } from "bullmq";

const redisUrl = process.env.REDIS_URL;

const globalForRedis = globalThis as unknown as {
  redisClient: ReturnType<typeof createClient> | undefined;
};

export const redis =
  globalForRedis.redisClient ??
  createClient({
    url: redisUrl,
  });

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redisClient = redis;
}

if (!redis.isOpen) {
  redis.connect().catch((err) => {
    console.error("Redis connection error:", err);
  });
}

// Helper to parse REDIS_URL into ConnectionOptions for BullMQ (which uses ioredis internally)
export const getBullMqConnection = (): ConnectionOptions => {
  if (!redisUrl) return { host: "127.0.0.1", port: 6379 };
  try {
    const parsed = new URL(redisUrl);
    return {
      host: parsed.hostname,
      port: parseInt(parsed.port || "6379"),
      username: parsed.username || undefined,
      password: parsed.password || undefined,
      tls: parsed.protocol === "rediss:" ? {} : undefined,
    };
  } catch (error) {
    console.error("Error parsing REDIS_URL for BullMQ connection, falling back:", error);
    return { host: "127.0.0.1", port: 6379 };
  }
};

export const bullMqConnection = getBullMqConnection();
