import { redis } from "./redis";

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<{
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}> {
  const now = Date.now();
  const clearBefore = now - windowSeconds * 1000;
  const identifier = `${now}-${Math.random().toString(36).substring(2, 7)}`;

  try {
    const multi = redis.multi();
    multi.zRemRangeByScore(key, 0, clearBefore);
    multi.zAdd(key, { score: now, value: identifier });
    multi.zCard(key);
    multi.expire(key, windowSeconds);

    const results = await multi.exec();
    
    // In node-redis v4/v5, multi.exec returns array of responses
    const requestCount = results[2] as unknown as number;
    const success = requestCount <= limit;

    return {
      success,
      limit,
      remaining: Math.max(0, limit - requestCount),
      reset: now + windowSeconds * 1000,
    };
  } catch (error) {
    console.error("Rate limiter error, allowing request by default:", error);
    return {
      success: true,
      limit,
      remaining: 1,
      reset: now + windowSeconds * 1000,
    };
  }
}
