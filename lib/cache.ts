interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  lastAccessed: number;
}

/**
 * Bounded O(1) LRU + TTL in-memory cache with in-flight request coalescing
 * to avoid redundant database and external API calls on hot paths.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly inflight = new Map<string, Promise<T>>();
  private readonly maxEntries: number;
  private readonly defaultTtlMs: number;

  constructor(defaultTtlMs: number = 5 * 60_000, maxEntries: number = 500) {
    this.defaultTtlMs = defaultTtlMs;
    this.maxEntries = maxEntries;
  }

  get(key: string, now: number = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    // Promote to most-recently-used position in Map insertion order in O(1)
    entry.lastAccessed = now;
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number = this.defaultTtlMs, now: number = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      this.evictOldest();
    }
    this.store.set(key, {
      value,
      expiresAt: now + ttlMs,
      lastAccessed: now,
    });
  }

  delete(key: string): void {
    this.store.delete(key);
    this.inflight.delete(key);
  }

  deleteByPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    for (const key of this.inflight.keys()) {
      if (key.startsWith(prefix)) {
        this.inflight.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
  }

  get size(): number {
    return this.store.size;
  }

  async getOrCompute(
    key: string,
    loader: () => Promise<T>,
    ttlMs: number = this.defaultTtlMs
  ): Promise<T> {
    const cached = this.get(key);
    if (cached !== undefined) {
      return cached;
    }

    const pending = this.inflight.get(key);
    if (pending) {
      return await pending;
    }

    const promise = loader()
      .then((fresh) => {
        this.set(key, fresh, ttlMs);
        return fresh;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return await promise;
  }

  private evictOldest(): void {
    const oldestKey = this.store.keys().next().value;
    if (oldestKey !== undefined) {
      this.store.delete(oldestKey);
    }
  }
}

export const profileCache = new TtlCache<unknown>(5 * 60_000, 500);
export const toxicologyCache = new TtlCache<unknown>(15 * 60_000, 300);
export const cleanSwapsCache = new TtlCache<unknown>(5 * 60_000, 300);
export const barcodeCache = new TtlCache<unknown>(30 * 60_000, 500);
export const weeklyPlanCache = new TtlCache<unknown>(30 * 60_000, 300);
export const sessionsCache = new TtlCache<unknown>(60_000, 300);
export const scanIngredientsCache = new TtlCache<unknown>(10 * 60_000, 400);

export function invalidateUserScanCaches(userId: string): void {
  weeklyPlanCache.delete(`weekly-plan:${userId}`);
  cleanSwapsCache.deleteByPrefix(`swaps:${userId}:`);
}

export function invalidateUserProfileCaches(userId: string): void {
  profileCache.delete(`profile:${userId}`);
  cleanSwapsCache.deleteByPrefix(`swaps:${userId}:`);
}

export function invalidateUserSessionCaches(userId: string): void {
  sessionsCache.deleteByPrefix(`sessions:${userId}`);
}
