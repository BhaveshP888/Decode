import { redirect } from 'next/navigation'

import { prisma } from '@/lib/db'
import { getCurrentUser } from '@/lib/supabase/server'
import CompareClient from '@/components/compare-client'

const MAX_DAILY_COMPARISONS = 2

export default async function ComparePage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  let remainingToday = MAX_DAILY_COMPARISONS
  let recentComparisons: Array<{
    id: string
    productNames: string[]
    verdict: string
    winnerIndex: number | null
    createdAt: Date
    reportJson: unknown
  }> = []

  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const [usedToday, recents] = await Promise.all([
      prisma.comparison.count({
        where: {
          userId: user.id,
          createdAt: { gte: oneDayAgo },
        },
      }),
      prisma.comparison.findMany({
        where: {
          userId: user.id,
          NOT: { verdict: 'Processing comparison...' },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          productNames: true,
          verdict: true,
          winnerIndex: true,
          createdAt: true,
          reportJson: true,
        },
      }),
    ])
    remainingToday = Math.max(0, MAX_DAILY_COMPARISONS - usedToday)
    recentComparisons = recents
  } catch {
    // Non-fatal fallback: client retains default state cleanly
  }

  return (
    <CompareClient
      initialRemainingToday={remainingToday}
      initialRecentComparisons={recentComparisons}
    />
  )
}
