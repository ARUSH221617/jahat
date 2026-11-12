import { createClient } from "redis";
import { ConnectionOptions } from "bullmq";
import { getSetting } from "@/lib/settings";

const rawRedisUrl = process.env.REDIS_URL;
// Normalize localhost to 127.0.0.1 to avoid Windows IPv6 resolution/reset issues
const redisUrl = rawRedisUrl ? rawRedisUrl.replace("//localhost:", "//127.0.0.1:") : undefined;

const globalForRedis = globalThis as unknown as {
  redisClient: ReturnType<typeof createClient> | undefined;
};

export const redis =
  globalForRedis.redisClient ??
  createClient({
    url: redisUrl,
    socket: {
      reconnectStrategy: (retries) => {
        if (retries > 3) {
          return new Error("Max Redis reconnection attempts reached");
        }
        return Math.min(retries * 500, 2000);
      },
    },
  });

globalForRedis.redisClient = redis;

redis.on("error", (err) => {
  // Silent in build time if disconnected
  if (process.env.NEXT_PHASE !== "phase-production-build") {
    console.warn("Redis client error:", err?.message || err);
  }
});

if (!redis.isOpen && process.env.NEXT_PHASE !== "phase-production-build") {
  redis.connect().catch((err) => {
    if (process.env.NEXT_PHASE !== "phase-production-build") {
      console.error("Redis connection error:", err?.message || err);
    }
  });
}

/**
 * Get configured Redis URL asynchronously from DB or env.
 */
export async function getRedisUrl(): Promise<string | undefined> {
  return await getSetting("REDIS_URL");
}

// Helper to parse REDIS_URL into ConnectionOptions for BullMQ (which uses ioredis internally)
export const getBullMqConnection = (customUrl?: string): ConnectionOptions => {
  const urlToParse = customUrl || redisUrl;
  if (!urlToParse) return { host: "127.0.0.1", port: 6379 };
  try {
    const parsed = new URL(urlToParse);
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

export const bullMqConnection = {
  ...getBullMqConnection(),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
};
