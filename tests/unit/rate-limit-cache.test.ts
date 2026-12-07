import { describe, expect, it } from 'bun:test'

import { TtlCache } from '@/lib/cache'
import {
  SlidingWindowRateLimiter,
  buildRateLimitHeaders,
} from '@/lib/rate-limit'

describe('SlidingWindowRateLimiter', () => {
  it('allows requests up to the limit, blocks excess with 429 headers, and resets after window', () => {
    const limiter = new SlidingWindowRateLimiter(10)
    const config = { limit: 2, windowMs: 10_000 }

    const first = limiter.check('user_1', config, 1_000)
    expect(first.allowed).toBe(true)
    expect(first.remaining).toBe(1)

    const second = limiter.check('user_1', config, 2_000)
    expect(second.allowed).toBe(true)
    expect(second.remaining).toBe(0)

    const blocked = limiter.check('user_1', config, 3_000)
    expect(blocked.allowed).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0)

    const headers = buildRateLimitHeaders(blocked)
    expect(headers['X-RateLimit-Limit']).toBe('2')
    expect(headers['X-RateLimit-Remaining']).toBe('0')
    expect(Number(headers['Retry-After'])).toBeGreaterThan(0)

    const recovered = limiter.check('user_1', config, 12_000)
    expect(recovered.allowed).toBe(true)
    expect(recovered.remaining).toBe(1)
  })

  it('evicts oldest keys cleanly when maxBuckets is reached', () => {
    const limiter = new SlidingWindowRateLimiter(2)
    const config = { limit: 5, windowMs: 60_000 }

    limiter.check('a', config, 100)
    limiter.check('b', config, 200)
    limiter.check('c', config, 300)

    expect(limiter.size).toBe(2)
  })
})

describe('TtlCache', () => {
  it('returns cached values before expiry and recomputes after TTL expiration', async () => {
    const cache = new TtlCache<string>(1_000, 3)

    cache.set('k1', 'val1', 1_000, 10_000)
    expect(cache.get('k1', 10_500)).toBe('val1')
    expect(cache.get('k1', 11_001)).toBeUndefined()

    let loaderCalls = 0
    const v1 = await cache.getOrCompute('k2', async () => {
      loaderCalls += 1
      return 'computed'
    })
    const v2 = await cache.getOrCompute('k2', async () => {
      loaderCalls += 1
      return 'should-not-run'
    })

    expect(v1).toBe('computed')
    expect(v2).toBe('computed')
    expect(loaderCalls).toBe(1)
  })

  it('deletes entries matching prefix cleanly', () => {
    const cache = new TtlCache<number>(60_000, 10)
    cache.set('swaps:user1:cereal', 1)
    cache.set('swaps:user1:snacks', 2)
    cache.set('swaps:user2:cereal', 3)

    cache.deleteByPrefix('swaps:user1:')
    expect(cache.get('swaps:user1:cereal')).toBeUndefined()
    expect(cache.get('swaps:user1:snacks')).toBeUndefined()
    expect(cache.get('swaps:user2:cereal')).toBe(3)
  })

  it('evicts least-recently-used entry in O(1) order and coalesces concurrent getOrCompute calls', async () => {
    const cache = new TtlCache<string>(60_000, 2)
    cache.set('a', '1', 60_000, 1_000)
    cache.set('b', '2', 60_000, 1_001)

    // Promote 'a' to most-recently-used so 'b' becomes the eviction target
    expect(cache.get('a', 1_002)).toBe('1')
    cache.set('c', '3', 60_000, 1_003)

    expect(cache.get('a', 1_004)).toBe('1')
    expect(cache.get('b', 1_004)).toBeUndefined()
    expect(cache.get('c', 1_004)).toBe('3')

    let loaderCalls = 0
    const [r1, r2] = await Promise.all([
      cache.getOrCompute('concurrent-key', async () => {
        loaderCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 10))
        return 'shared-value'
      }),
      cache.getOrCompute('concurrent-key', async () => {
        loaderCalls += 1
        return 'duplicate-value'
      }),
    ])

    expect(r1).toBe('shared-value')
    expect(r2).toBe('shared-value')
    expect(loaderCalls).toBe(1)
  })
})
