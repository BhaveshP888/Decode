export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
  lastAccessed: number;
}

const DEFAULT_MAX_BUCKETS = 2000;

/**
 * Bounded in-memory sliding-window rate limiter for API route protection.
 * Prevents runaway abuse and protects downstream AI/DB quotas on warm serverless instances.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, BucketEntry>();
  private readonly maxBuckets: number;

  constructor(maxBuckets: number = DEFAULT_MAX_BUCKETS) {
    this.maxBuckets = maxBuckets;
  }

  check(key: string, config: RateLimitConfig, now: number = Date.now()): RateLimitResult {
    const windowStart = now - config.windowMs;
    const existing = this.buckets.get(key);
    const activeTimestamps = existing
      ? existing.timestamps.filter((ts) => ts > windowStart)
      : [];

    if (activeTimestamps.length >= config.limit) {
      const oldest = activeTimestamps[0] ?? now;
      const resetAt = oldest + config.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
      this.buckets.set(key, { timestamps: activeTimestamps, lastAccessed: now });
      return {
        allowed: false,
        limit: config.limit,
        remaining: 0,
        resetAt,
        retryAfterSeconds,
      };
    }

    activeTimestamps.push(now);
    if (!this.buckets.has(key) && this.buckets.size >= this.maxBuckets) {
      this.evictOldest();
    }
    this.buckets.set(key, { timestamps: activeTimestamps, lastAccessed: now });

    const oldest = activeTimestamps[0] ?? now;
    return {
      allowed: true,
      limit: config.limit,
      remaining: Math.max(0, config.limit - activeTimestamps.length),
      resetAt: oldest + config.windowMs,
      retryAfterSeconds: 0,
    };
  }

  clear(): void {
    this.buckets.clear();
  }

  get size(): number {
    return this.buckets.size;
  }

  private evictOldest(): void {
    let oldestKey: string | undefined;
    let oldestTime = Infinity;
    for (const [k, v] of this.buckets.entries()) {
      if (v.lastAccessed < oldestTime) {
        oldestTime = v.lastAccessed;
        oldestKey = k;
      }
    }
    if (oldestKey !== undefined) {
      this.buckets.delete(oldestKey);
    }
  }
}

export const apiRateLimiter = new SlidingWindowRateLimiter();

export const RATE_LIMIT_POLICIES = {
  scan: { limit: 15, windowMs: 60_000 },
  guruChat: { limit: 20, windowMs: 60_000 },
  weeklyPlan: { limit: 8, windowMs: 60 * 60_000 },
  barcode: { limit: 30, windowMs: 60_000 },
  profileWrite: { limit: 20, windowMs: 60_000 },
} as const;

export function buildRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.allowed) {
    headers['Retry-After'] = String(result.retryAfterSeconds);
  }
  return headers;
}
