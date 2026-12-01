import { describe, expect, it } from 'bun:test'

import { runKeepaliveCheck, verifyCronAuthorization } from '@/lib/keepalive'

describe('Keepalive Cron Authorization & Execution', () => {
  it('fails closed with 500 when CRON_SECRET is missing', () => {
    const result = verifyCronAuthorization('Bearer anything', undefined)
    expect(result).toEqual({
      authorized: false,
      status: 500,
      error: 'Server misconfiguration: CRON_SECRET is required',
    })
  })

  it('rejects missing or invalid bearer tokens with 401', () => {
    expect(verifyCronAuthorization(null, 'super-secret-token')).toEqual({
      authorized: false,
      status: 401,
      error: 'Unauthorized',
    })

    expect(verifyCronAuthorization('Bearer wrong-token', 'super-secret-token')).toEqual({
      authorized: false,
      status: 401,
      error: 'Unauthorized',
    })
  })

  it('authorizes matching bearer token cleanly', () => {
    expect(verifyCronAuthorization('Bearer super-secret-token', 'super-secret-token')).toEqual({
      authorized: true,
    })
  })

  it('runs DB ping and Supabase REST check with timeout signal', async () => {
    let seenUrl = ''
    let seenHasSignal = false

    const result = await runKeepaliveCheck({
      pingDb: async () => [{ ping: 1, ingredientCount: 42 }],
      supabaseUrl: 'https://example.supabase.co',
      supabaseKey: 'anon-key',
      fetchFn: async (input: string | URL | Request, init?: RequestInit) => {
        seenUrl = String(input)
        seenHasSignal = Boolean(init?.signal)
        return new Response(null, { status: 200 })
      },
    })

    expect(result.success).toBe(true)
    expect(result.dbPing).toEqual([{ ping: 1, ingredientCount: 42 }])
    expect(result.restApi).toBe('status_200')
    expect(seenUrl).toBe('https://example.supabase.co/rest/v1/')
    expect(seenHasSignal).toBe(true)
  })

  it('degrades REST status gracefully when REST fetch fails after DB ping succeeds', async () => {
    const result = await runKeepaliveCheck({
      pingDb: async () => [{ ping: 1, ingredientCount: 0 }],
      supabaseUrl: 'https://example.supabase.co',
      supabaseKey: 'anon-key',
      fetchFn: async () => {
        throw new Error('Network timeout')
      },
    })

    expect(result.success).toBe(true)
    expect(result.restApi).toBe('failed')
  })
})
