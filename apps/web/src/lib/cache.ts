import { redis } from "@/lib/redis";

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
  staleTtlMs: number;
  tags?: string[];
}

interface SWROptions {
  /**
   * Fresh time in seconds. During this window, cached data is served instantly
   * without any database queries. Default is 300 (5 minutes).
   */
  ttlSeconds?: number;
  /**
   * Grace period in seconds where stale data can be served immediately while
   * a background revalidation executes. Default is 3600 (1 hour).
   */
  staleTtlSeconds?: number;
  /**
   * Cache invalidation tags (e.g. ['landing', 'courses']).
   */
  tags?: string[];
  /**
   * Whether to sync with Redis if connected. Default is true.
   */
  useRedis?: boolean;
}

class CacheManager {
  private memCache = new Map<string, CacheEntry<any>>();
  private inFlight = new Map<string, Promise<any>>();
  private hits = 0;
  private misses = 0;
  private revalidations = 0;

  /**
   * Retrieve cached data or compute and cache with Stale-While-Revalidate semantics.
   */
  async swr<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: SWROptions = {}
  ): Promise<T> {
    const ttlSeconds = options.ttlSeconds ?? 300;
    const staleTtlSeconds = options.staleTtlSeconds ?? 3600;
    const ttlMs = ttlSeconds * 1000;
    const staleTtlMs = staleTtlSeconds * 1000;
    const now = Date.now();

    // 1. Check L1 In-Memory Cache
    const entry = this.memCache.get(key);
    if (entry) {
      const age = now - entry.timestamp;
      // Fresh hit: return immediately
      if (age < entry.ttlMs) {
        this.hits++;
        return entry.data as T;
      }

      // Stale hit: return immediately, revalidate in background
      if (age < entry.staleTtlMs) {
        this.hits++;
        this.revalidateInBackground(key, fetcher, ttlMs, staleTtlMs, options.tags, options.useRedis ?? true);
        return entry.data as T;
      }
    }

    // 2. Coalesce concurrent requests (single-flight) to prevent thundering herd
    if (this.inFlight.has(key)) {
      this.hits++;
      return this.inFlight.get(key)!;
    }

    // 3. Cache Miss: Execute fetcher (check L2 Redis first if available)
    this.misses++;
    const promise = (async () => {
      try {
        // Try L2 Redis if available and in-memory was cold
        if ((options.useRedis ?? true) && redis && redis.isOpen) {
          try {
            const raw = await redis.get(`cache:${key}`);
            if (raw) {
              const parsed = JSON.parse(raw);
              this.memCache.set(key, {
                data: parsed,
                timestamp: Date.now(),
                ttlMs,
                staleTtlMs,
                tags: options.tags,
              });
              return parsed as T;
            }
          } catch {
            // Ignore Redis read error and fall back to fetcher
          }
        }

        const data = await fetcher();

        // Store in L1 memory
        this.memCache.set(key, {
          data,
          timestamp: Date.now(),
          ttlMs,
          staleTtlMs,
          tags: options.tags,
        });

        // Store in L2 Redis asynchronously
        if (options.useRedis ?? true) {
          this.writeToRedis(key, ttlSeconds, data);
        }

        return data;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  /**
   * Revalidate key in background without blocking the caller.
   */
  private revalidateInBackground<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlMs: number,
    staleTtlMs: number,
    tags?: string[],
    useRedis = true
  ) {
    if (this.inFlight.has(key)) return;

    this.revalidations++;
    const promise = (async () => {
      try {
        const data = await fetcher();
        this.memCache.set(key, {
          data,
          timestamp: Date.now(),
          ttlMs,
          staleTtlMs,
          tags,
        });

        if (useRedis) {
          const ttlSec = Math.floor(ttlMs / 1000);
          this.writeToRedis(key, ttlSec, data);
        }
      } catch (err) {
        console.warn(`[CacheManager] Background revalidation failed for ${key}:`, err);
        // Note: Existing stale entry is preserved in memCache so visitors still receive content
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
  }

  /**
   * Serialize and write cache data to L2 Redis asynchronously without throwing.
   */
  private writeToRedis(key: string, ttlSeconds: number, data: unknown) {
    if (!redis || !redis.isOpen || ttlSeconds <= 0) return;

    try {
      const serialized = JSON.stringify(data, (_k, v) =>
        typeof v === "bigint" ? v.toString() : v
      );
      redis.setEx(`cache:${key}`, ttlSeconds, serialized).catch(() => {});
    } catch {
      // Ignore serialization errors for L2 cache so L1 and the caller are unaffected
    }
  }

  /**
   * Invalidate a single cache key.
   */
  invalidateKey(key: string) {
    this.memCache.delete(key);
    if (redis && redis.isOpen) {
      redis.del(`cache:${key}`).catch(() => {});
    }
  }

  /**
   * Invalidate all keys matching a specific tag (e.g. 'courses', 'landing', 'blog').
   */
  invalidateTag(tag: string) {
    for (const [key, entry] of this.memCache.entries()) {
      if (entry.tags && entry.tags.includes(tag)) {
        this.memCache.delete(key);
        if (redis && redis.isOpen) {
          redis.del(`cache:${key}`).catch(() => {});
        }
      }
    }
  }

  /**
   * Clear entire memory cache.
   */
  clear() {
    this.memCache.clear();
  }

  /**
   * Return cache diagnostics and hit rates.
   */
  getStats() {
    return {
      size: this.memCache.size,
      hits: this.hits,
      misses: this.misses,
      revalidations: this.revalidations,
      hitRate:
        this.hits + this.misses > 0
          ? ((this.hits / (this.hits + this.misses)) * 100).toFixed(1) + "%"
          : "0%",
    };
  }
}

// Preserve cache instance across hot-reloads and request lifecycles
const globalForCache = globalThis as unknown as {
  cacheManager: CacheManager | undefined;
};

export const cacheManager = globalForCache.cacheManager ?? new CacheManager();
globalForCache.cacheManager = cacheManager;

/**
 * Convenience helper for caching data with Stale-While-Revalidate semantics.
 */
export async function swrCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: SWROptions
): Promise<T> {
  return cacheManager.swr(key, fetcher, options);
}

/**
 * Invalidate cache by tag.
 */
export function invalidateCacheTag(tag: string) {
  cacheManager.invalidateTag(tag);
}

/**
 * Invalidate cache by key.
 */
export function invalidateCacheKey(key: string) {
  cacheManager.invalidateKey(key);
}
