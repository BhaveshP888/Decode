import { NextResponse } from 'next/server'

import { runKeepaliveCheck, verifyCronAuthorization } from '@/lib/keepalive'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

export async function GET(request: Request) {
  try {
    const authResult = verifyCronAuthorization(
      request.headers.get('authorization'),
      process.env.CRON_SECRET
    )

    if (!authResult.authorized) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status ?? 401 }
      )
    }

    const result = await runKeepaliveCheck()
    return NextResponse.json(result)
  } catch (error: unknown) {
    console.error('Keepalive cron error:', error)
    return NextResponse.json(
      {
        success: false,
        error: 'Keepalive operation failed',
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    )
  }
}
