import { NextRequest, NextResponse } from 'next/server'

import { prisma } from '@/lib/db'
import { createClient } from '@/lib/supabase/server'

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    const { id } = await context.params
    const scanId = id?.trim()
    if (!scanId) {
      return NextResponse.json({ error: 'Valid scan id is required.' }, { status: 400 })
    }

    const scan = await prisma.scan.findFirst({
      where: { id: scanId, userId: user.id },
      select: {
        id: true,
        productName: true,
        inputType: true,
        rawInput: true,
        overallScore: true,
        summary: true,
        createdAt: true,
        reportJson: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    })

    if (!scan) {
      return NextResponse.json({ error: 'Scan report not found.' }, { status: 404 })
    }

    return NextResponse.json({ scan })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('Failed to fetch scan details:', message)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
