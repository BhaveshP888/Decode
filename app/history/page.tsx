import { unstable_cache } from 'next/cache'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import {
  CalendarCheck,
  Sparkle,
} from '@phosphor-icons/react/dist/ssr'

import { getCurrentUser } from '@/lib/supabase/server'
import { prisma } from '@/lib/db'
import {
  computeExposureTelemetry,
  type ExposureItemRecord,
  type ExposureScanRecord,
} from '@/lib/exposure'
import Navbar from '@/components/navbar'
import HistoryClient from '@/components/history-client'

export default async function HistoryPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/login')
  }

  const getCachedHistoryData = unstable_cache(
    async () => {
      const [userScans, userExposures] = await Promise.all([
        prisma.scan.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            productName: true,
            inputType: true,
            rawInput: true,
            overallScore: true,
            summary: true,
            createdAt: true,
            ingredients: {
              select: {
                ingredient: {
                  select: {
                    id: true,
                    name: true,
                  },
                },
              },
            },
          },
        }),
        prisma.exposureTracking.findMany({
          where: { userId: user.id },
          orderBy: { exposureCount: 'desc' },
          take: 50,
          select: {
            id: true,
            exposureCount: true,
            trend: true,
            lastSeenAt: true,
            ingredient: {
              select: {
                id: true,
                name: true,
                origin: true,
                category: true,
                pros: true,
                cons: true,
                longTermNeg: true,
                riskLevel: true,
                counterNeeded: true,
                counterNutrients: true,
                counterSuggestions: true,
                didYouKnow: true,
              },
            },
          },
        }),
      ])
      return { scans: userScans, exposures: userExposures }
    },
    ['history-page-data', user.id],
    {
      tags: [`scans:${user.id}`],
      revalidate: 120,
    }
  )

  const { scans, exposures } = await getCachedHistoryData()
  const serializedScans = scans as unknown as ExposureScanRecord[]
  const serializedExposures = exposures as unknown as ExposureItemRecord[]
  const telemetry = computeExposureTelemetry(serializedScans, serializedExposures)

  return (
    <div className="min-h-[100dvh] bg-[#080a09] bg-assay-grid text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-7">
        {/* Compact Clinical Monograph Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.08] pb-6">
          <div className="space-y-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-400 block">
              Cumulative Additive Ledger // Drift Analytics
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-[#f4f1ea] leading-[1.02]">
              Exposure <span className="italic text-emerald-400">Profile.</span>
            </h1>
            <p className="text-[#9ca39b] text-sm sm:text-base max-w-xl leading-relaxed">
              Track cumulative additive patterns across every decoded label and inspect historical biochemical reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/plan"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 px-4 h-10 text-xs font-semibold text-emerald-300 transition-colors duration-150"
            >
              <CalendarCheck size={14} weight="bold" aria-hidden="true" />
              <span>Weekly Counter-Plan</span>
            </Link>
            <Link
              href="/guru"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#f4f1ea]/[0.09] bg-[#101311] hover:bg-[#161b18] px-4 h-10 text-xs font-medium text-[#f4f1ea] transition-colors duration-150"
            >
              <Sparkle size={14} weight="fill" className="text-emerald-400" aria-hidden="true" />
              <span>Ask Health Guru</span>
            </Link>
          </div>
        </header>

        <HistoryClient
          scans={serializedScans}
          exposures={serializedExposures}
          telemetry={telemetry}
        />
      </main>
    </div>
  )
}
