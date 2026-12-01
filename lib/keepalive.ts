import { timingSafeEqual } from 'node:crypto'

import { prisma } from '@/lib/db'

export interface CronAuthResult {
  authorized: boolean
  status?: 401 | 500
  error?: string
}

export interface KeepalivePingRow {
  ping: number
  ingredientCount: number
}

export interface KeepaliveResult {
  success: true
  message: string
  timestamp: string
  dbPing: KeepalivePingRow[]
  restApi: string
}

export interface KeepaliveDeps {
  pingDb?: () => Promise<KeepalivePingRow[]>
  fetchFn?: (input: string | URL | Request, init?: RequestInit) => Promise<Response>
  supabaseUrl?: string
  supabaseKey?: string
}

/**
 * Validates the Bearer authorization header against CRON_SECRET in constant time.
 * Fails closed with 500 if CRON_SECRET is not configured in the environment.
 */
export function verifyCronAuthorization(
  authHeader: string | null,
  cronSecret: string | undefined
): CronAuthResult {
  if (!cronSecret) {
    return {
      authorized: false,
      status: 500,
      error: 'Server misconfiguration: CRON_SECRET is required',
    }
  }

  const expectedHeader = `Bearer ${cronSecret}`
  const isAuthorized =
    Boolean(authHeader) &&
    authHeader!.length === expectedHeader.length &&
    timingSafeEqual(Buffer.from(authHeader!), Buffer.from(expectedHeader))

  if (!isAuthorized) {
    return {
      authorized: false,
      status: 401,
      error: 'Unauthorized',
    }
  }

  return { authorized: true }
}

/**
 * Executes a real PostgreSQL table read and a Supabase REST ping
 * to keep Supabase compute and API activity timers active.
 */
export async function runKeepaliveCheck(
  deps: KeepaliveDeps = {}
): Promise<KeepaliveResult> {
  const pingDb =
    deps.pingDb ??
    (() =>
      prisma.$queryRaw<KeepalivePingRow[]>`
        SELECT 1 AS ping, (SELECT COUNT(*)::int FROM "Ingredient") AS "ingredientCount"
      `)

  const fetchFn = deps.fetchFn ?? fetch
  const supabaseUrl = deps.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = deps.supabaseKey ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  const dbPing = await pingDb()

  let restStatus = 'skipped'
  if (supabaseUrl && supabaseKey) {
    try {
      const restRes = await fetchFn(`${supabaseUrl}/rest/v1/`, {
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${supabaseKey}`,
        },
        signal: AbortSignal.timeout(5000),
      })
      restStatus = `status_${restRes.status}`
    } catch {
      restStatus = 'failed'
    }
  }

  return {
    success: true,
    message: 'Supabase keepalive ping successful. Compute timer reset.',
    timestamp: new Date().toISOString(),
    dbPing,
    restApi: restStatus,
  }
}
