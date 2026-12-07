'use client'

import { useState } from 'react'
import Image from 'next/image'
import {
  LazyMotion,
  domAnimation,
  m,
  AnimatePresence,
  MotionConfig,
} from 'motion/react'
import { createClient } from '@/lib/supabase/client'
import {
  Sparkle,
  ArrowRight,
  Camera,
  Barcode,
  Scales,
  ShieldCheck,
  ChartLineUp,
  CalendarCheck,
  Warning,
  CheckCircle,
  Eye,
  Flask,
} from '@phosphor-icons/react'

function NavBar({ onLogin, loading }: { onLogin: () => void; loading: boolean }) {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 sm:px-6 md:px-12 h-16 border-b border-[#f4f1ea]/[0.08] bg-[#080a09]/92 backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg border border-emerald-500/25 bg-[#101311] flex items-center justify-center overflow-hidden">
          <Image src="/icon.png" alt="Decode Logo" width={28} height={28} className="object-cover" />
        </div>
        <span className="font-serif text-xl text-[#f4f1ea] tracking-tight leading-none">
          Decode
        </span>
        <span className="hidden sm:inline font-mono text-[10px] uppercase tracking-[0.18em] text-[#6b736b]">
          Assay Lab
        </span>
      </div>

      <button
        id="nav-login-btn"
        type="button"
        onClick={onLogin}
        disabled={loading}
        className="flex items-center gap-2 px-4 h-10 rounded-xl bg-[#f4f1ea] text-[#080a09] text-xs sm:text-sm font-semibold hover:bg-white active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer"
      >
        {loading ? (
          <span className="w-3.5 h-3.5 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
        ) : (
          <ArrowRight size={14} weight="bold" aria-hidden="true" />
        )}
        <span>{loading ? 'Redirecting…' : 'Open Assay Lab'}</span>
      </button>
    </nav>
  )
}

function LivingLabelPreview() {
  const [viewMode, setViewMode] = useState<'marketing' | 'decoded'>('decoded')

  return (
    <div className="rounded-2xl border border-[#f4f1ea]/10 bg-[#101311] shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)] overflow-hidden">
      {/* Top Specimen Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#f4f1ea]/[0.08] bg-[#161b18] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9ca39b] truncate">
            Specimen // Energy Elixir
          </span>
        </div>

        {/* Toggle */}
        <div
          role="tablist"
          aria-label="Label preview view mode"
          className="flex items-center gap-1 p-1 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.08] text-xs shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'marketing'}
            onClick={() => setViewMode('marketing')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              viewMode === 'marketing'
                ? 'bg-[#161b18] text-[#f4f1ea] font-medium border border-[#f4f1ea]/10'
                : 'text-[#9ca39b] hover:text-[#f4f1ea] border border-transparent'
            }`}
          >
            Front Claim
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'decoded'}
            onClick={() => setViewMode('decoded')}
            className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
              viewMode === 'decoded'
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 font-medium'
                : 'text-[#9ca39b] hover:text-emerald-300 border border-transparent'
            }`}
          >
            <Flask size={13} weight="fill" aria-hidden="true" />
            <span>Assay</span>
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="p-5 sm:p-6 min-h-[340px] flex flex-col justify-between">
        <AnimatePresence mode="wait">
          {viewMode === 'marketing' ? (
            <m.div
              key="marketing"
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <span className="font-mono text-[10px] font-medium text-emerald-400 uppercase tracking-[0.16em]">
                  Package Buzzwords
                </span>
                <h4 className="font-serif text-3xl text-[#f4f1ea] tracking-tight">
                  Volt Spark — <span className="italic text-emerald-300">Zero Citrus</span>
                </h4>
                <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                  &ldquo;100% plant-powered focus with botanical extracts, essential electrolytes, and zero added sugars for pristine vitality.&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-1">
                <div className="p-3.5 rounded-xl bg-[#161b18] border border-[#f4f1ea]/[0.07] text-center">
                  <span className="block font-mono text-base font-semibold text-[#f4f1ea]">0g</span>
                  <span className="font-mono text-[10px] text-[#6b736b] uppercase tracking-wider">Sugar</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#161b18] border border-[#f4f1ea]/[0.07] text-center">
                  <span className="block font-mono text-base font-semibold text-emerald-300">Clean</span>
                  <span className="font-mono text-[10px] text-[#6b736b] uppercase tracking-wider">Botanicals</span>
                </div>
                <div className="p-3.5 rounded-xl bg-[#161b18] border border-[#f4f1ea]/[0.07] text-center">
                  <span className="block font-mono text-base font-semibold text-[#f4f1ea]">B-Complex</span>
                  <span className="font-mono text-[10px] text-[#6b736b] uppercase tracking-wider">Vitamins</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.06] text-xs text-[#9ca39b] flex items-center gap-2.5">
                <Eye size={16} className="text-[#6b736b] shrink-0" aria-hidden="true" />
                <span>On the shelf, front-panel claims mask synthetic preservation agents.</span>
              </div>
            </m.div>
          ) : (
            <m.div
              key="decoded"
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.99 }}
              transition={{ duration: 0.2 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#f4f1ea]/[0.06] pb-3.5">
                <div>
                  <span className="font-mono text-[10px] font-medium text-[#6b736b] uppercase tracking-[0.16em]">
                    Biochemical Purity Index
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5 tabular-nums">
                    <span className="font-mono text-3xl font-bold text-rose-400">3.4</span>
                    <span className="font-mono text-xs text-[#6b736b]">/10.0</span>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-rose-500/12 border border-rose-500/30 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                  High Caution
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-rose-500/[0.08] border border-rose-500/30 flex items-start gap-2.5">
                  <Warning size={15} className="text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#f4f1ea]">Sodium Benzoate</span>
                      <span className="font-mono text-[10px] text-rose-300">E211</span>
                    </div>
                    <p className="text-[11px] text-[#9ca39b] mt-0.5 leading-relaxed">
                      Preservative. Can form benzene traces when combined with citric or ascorbic acid.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/[0.08] border border-amber-500/30 flex items-start gap-2.5">
                  <Warning size={15} className="text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#f4f1ea]">Citric Acid</span>
                      <span className="font-mono text-[10px] text-amber-300">Synthetic</span>
                    </div>
                    <p className="text-[11px] text-[#9ca39b] mt-0.5 leading-relaxed">
                      Produced via Aspergillus niger fermentation rather than whole-fruit citrus extract.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-center justify-between gap-2">
                <span>Counter: Pair with Vitamin C foods or whole botanical infusions</span>
                <ArrowRight size={14} className="shrink-0" aria-hidden="true" />
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <div className="pt-3 border-t border-[#f4f1ea]/[0.06] flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#6b736b]">
          <span>Toggle tabs to compare claim vs assay</span>
          <span className="text-emerald-400">Decode Engine</span>
        </div>
      </div>
    </div>
  )
}

export default function LandingPage() {
  const [loginLoading, setLoginLoading] = useState(false)

  const handleLogin = async () => {
    setLoginLoading(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) {
      console.error('Login redirect error:', error.message)
      setLoginLoading(false)
    }
  }

  const fadeUp = (delay: number) => ({
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.45, delay, ease: [0.16, 1, 0.3, 1] as const },
  })

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-[100dvh] bg-[#080a09] bg-assay-grid text-[#f4f1ea] selection:bg-emerald-500/25 overflow-x-hidden">
          <NavBar onLogin={handleLogin} loading={loginLoading} />

          {/* ── HERO SECTION ────────────────────────────────────────── */}
          <section className="relative pt-28 pb-16 sm:pt-36 sm:pb-24 px-4 sm:px-6 md:px-12 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left Column: Editorial Headline & CTA */}
              <div className="lg:col-span-7 space-y-6">
                <m.div
                  {...fadeUp(0)}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono text-[11px] uppercase tracking-[0.14em]"
                >
                  <Sparkle size={12} weight="fill" aria-hidden="true" />
                  <span>Biochemical Label Intelligence</span>
                </m.div>

                <m.h1
                  {...fadeUp(0.08)}
                  className="font-serif text-5xl sm:text-6xl md:text-7xl lg:text-[5rem] tracking-tight text-[#f4f1ea] leading-[0.98]"
                >
                  Know what enters <br className="hidden sm:inline" />
                  your <span className="italic text-emerald-400">body.</span>
                </m.h1>

                <m.p
                  {...fadeUp(0.16)}
                  className="text-[#9ca39b] text-base sm:text-lg leading-relaxed max-w-xl"
                >
                  Decode translates opaque chemical E-numbers, hidden allergens, synthetic sweeteners, and pharmaceutical excipients into clinical-grade clarity in seconds.
                </m.p>

                {/* Primary CTA */}
                <m.div {...fadeUp(0.22)} className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    id="hero-login-btn"
                    type="button"
                    onClick={handleLogin}
                    disabled={loginLoading}
                    className="flex items-center gap-2.5 px-7 h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080a09] font-semibold text-sm transition-all active:scale-[0.98] shadow-[0_0_28px_-6px_rgba(52,211,153,0.45)] disabled:opacity-60 cursor-pointer"
                  >
                    {loginLoading ? (
                      <span className="w-4 h-4 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
                    ) : (
                      <ArrowRight size={16} weight="bold" aria-hidden="true" />
                    )}
                    <span>{loginLoading ? 'Signing in with Google…' : 'Start Decoding Free'}</span>
                  </button>

                  <span className="font-mono text-xs text-[#6b736b] uppercase tracking-wider">
                    Zero ads · Instant assay
                  </span>
                </m.div>

                {/* Clinical Pillars */}
                <m.div
                  {...fadeUp(0.28)}
                  className="grid grid-cols-3 gap-4 pt-6 border-t border-[#f4f1ea]/[0.08] max-w-lg"
                >
                  <div>
                    <span className="font-mono text-[10px] text-emerald-400 block mb-0.5">01 // OCR</span>
                    <div className="font-semibold text-[#f4f1ea] text-sm sm:text-base">Camera Vision</div>
                    <div className="text-[11px] text-[#6b736b] mt-0.5">Snap curved packaging</div>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-amber-400 block mb-0.5">02 // UPC</span>
                    <div className="font-semibold text-[#f4f1ea] text-sm sm:text-base">Barcode Lookup</div>
                    <div className="text-[11px] text-[#6b736b] mt-0.5">OpenFoodFacts match</div>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-sky-400 block mb-0.5">03 // LOG</span>
                    <div className="font-semibold text-[#f4f1ea] text-sm sm:text-base">Exposure Ledger</div>
                    <div className="text-[11px] text-[#6b736b] mt-0.5">Track additive drift</div>
                  </div>
                </m.div>
              </div>

              {/* Right Column: Interactive Specimen Assay */}
              <div className="lg:col-span-5">
                <m.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                >
                  <LivingLabelPreview />
                </m.div>
              </div>
            </div>
          </section>

          {/* ── 3 CORE DIAGNOSTIC CAPABILITIES ──────────────────────── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-16 sm:py-24 border-t border-[#f4f1ea]/[0.08]">
            <div className="mb-12 space-y-2">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-emerald-400">
                Assay Architecture
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#f4f1ea] tracking-tight">
                Built for the <span className="italic text-emerald-400">aisle,</span> not the lab.
              </h2>
              <p className="text-[#9ca39b] text-sm sm:text-base max-w-xl">
                Verify packaged foods, supplements, and OTC medicines without decoding microscopic chemical lists manually.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 sm:p-7 space-y-4 hover:border-emerald-500/30 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-300">
                    <Camera size={22} weight="duotone" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[10px] text-[#6b736b] tracking-widest">MODULE 01</span>
                </div>
                <h3 className="font-semibold text-lg text-[#f4f1ea]">Multimodal Label Vision</h3>
                <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                  Snap curved bottles, foil pouches, or multi-language packaging. In-browser compression optimizes images for rapid Gemini extraction.
                </p>
              </div>

              <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 sm:p-7 space-y-4 hover:border-amber-500/30 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-300">
                    <Barcode size={22} weight="duotone" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[10px] text-[#6b736b] tracking-widest">MODULE 02</span>
                </div>
                <h3 className="font-semibold text-lg text-[#f4f1ea]">Barcode Catalog Match</h3>
                <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                  Lookup EAN/UPC barcodes against OpenFoodFacts in milliseconds, with instant camera-scan fallback for regional packaging.
                </p>
              </div>

              <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 sm:p-7 space-y-4 hover:border-sky-500/30 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/25 flex items-center justify-center text-sky-300">
                    <Scales size={22} weight="duotone" aria-hidden="true" />
                  </div>
                  <span className="font-mono text-[10px] text-[#6b736b] tracking-widest">MODULE 03</span>
                </div>
                <h3 className="font-semibold text-lg text-[#f4f1ea]">Side-by-Side Assay</h3>
                <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                  Compare 2 to 4 products across emulsifiers, preservatives, sweeteners, and clean-label integrity to declare a clear winner.
                </p>
              </div>
            </div>
          </section>

          {/* ── CUMULATIVE EXPOSURE SECTION ─────────────────────────── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 py-16 sm:py-24 border-t border-[#f4f1ea]/[0.08]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 font-mono text-[11px] uppercase tracking-[0.14em]">
                  <ChartLineUp size={14} weight="bold" aria-hidden="true" />
                  <span>Cumulative Exposure Drift</span>
                </div>
                <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl text-[#f4f1ea] tracking-tight leading-[1.06]">
                  One additive is minor. <br />
                  Daily accumulation <span className="italic text-emerald-400">compounds.</span>
                </h2>
                <p className="text-[#9ca39b] text-sm sm:text-base leading-relaxed">
                  Decode aggregates every scanned label across time to surface repeating emulsifiers, colorants, and preservatives alongside practical nutritional counters.
                </p>

                <div className="space-y-3 pt-1 text-xs sm:text-sm">
                  <div className="flex items-center gap-3 text-[#f4f1ea]/90">
                    <CheckCircle size={18} className="text-emerald-400 shrink-0" weight="fill" aria-hidden="true" />
                    <span>Personal allergen alerts elevated above every score</span>
                  </div>
                  <div className="flex items-center gap-3 text-[#f4f1ea]/90">
                    <CheckCircle size={18} className="text-emerald-400 shrink-0" weight="fill" aria-hidden="true" />
                    <span>EFSA &amp; FDA toxicology monograph grounding via Health Guru</span>
                  </div>
                  <div className="flex items-center gap-3 text-[#f4f1ea]/90">
                    <CheckCircle size={18} className="text-emerald-400 shrink-0" weight="fill" aria-hidden="true" />
                    <span>Weekly counter-plans with neutralizing foods and cleaner swaps</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 sm:p-7 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#f4f1ea]/[0.08] pb-4">
                    <div className="flex items-center gap-2.5">
                      <CalendarCheck size={18} className="text-emerald-400" aria-hidden="true" />
                      <span className="font-semibold text-sm text-[#f4f1ea]">
                        Sample 7-Day Exposure Drift
                      </span>
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#6b736b]">
                      Simulated Ledger
                    </span>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#f4f1ea]">
                          Emulsifiers (Polysorbate 80 &amp; Carrageenan)
                        </span>
                        <span className="font-mono text-rose-400 font-semibold tabular-nums">5×</span>
                      </div>
                      <div className="w-full h-2 bg-[#080a09] rounded-full overflow-hidden border border-[#f4f1ea]/[0.05]">
                        <div className="h-full bg-rose-500 rounded-full w-[80%]" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#f4f1ea]">
                          Preservatives (Sodium Benzoate &amp; Sorbates)
                        </span>
                        <span className="font-mono text-amber-400 font-semibold tabular-nums">3×</span>
                      </div>
                      <div className="w-full h-2 bg-[#080a09] rounded-full overflow-hidden border border-[#f4f1ea]/[0.05]">
                        <div className="h-full bg-amber-500 rounded-full w-[50%]" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#f4f1ea]">Whole Botanical Staples</span>
                        <span className="font-mono text-emerald-400 font-semibold tabular-nums">12×</span>
                      </div>
                      <div className="w-full h-2 bg-[#080a09] rounded-full overflow-hidden border border-[#f4f1ea]/[0.05]">
                        <div className="h-full bg-emerald-500 rounded-full w-[90%]" />
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-200 flex items-start gap-2.5 leading-relaxed">
                    <ShieldCheck size={17} className="text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Protocol note: Add soluble dietary fibers (chia seeds, rolled oats) to help mitigate synthetic emulsifier exposure.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── BOTTOM CTA ────────────────────────────────────────── */}
          <section className="border-t border-[#f4f1ea]/[0.08] bg-[#101311]/55">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 md:px-12 py-20 sm:py-24 text-center space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono text-[11px] uppercase tracking-[0.14em]">
                <Sparkle size={12} weight="fill" aria-hidden="true" />
                <span>Ready in 10 Seconds</span>
              </div>

              <h2 className="font-serif text-4xl sm:text-5xl md:text-6xl text-[#f4f1ea] tracking-tight leading-tight">
                Stop guessing what you <span className="italic text-emerald-400">consume.</span>
              </h2>
              <p className="text-[#9ca39b] text-sm sm:text-base max-w-lg mx-auto leading-relaxed">
                Free, instant ingredient intelligence for shoppers, patients, and allergen-conscious households.
              </p>

              <div className="pt-2">
                <button
                  id="bottom-login-btn"
                  type="button"
                  onClick={handleLogin}
                  disabled={loginLoading}
                  className="inline-flex items-center gap-2.5 px-8 h-12 rounded-xl bg-[#f4f1ea] text-[#080a09] font-semibold text-sm hover:bg-white active:scale-[0.98] transition-all shadow-[0_0_40px_-12px_rgba(244,241,234,0.3)] disabled:opacity-60 cursor-pointer"
                >
                  {loginLoading ? (
                    <span className="w-4 h-4 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
                  ) : (
                    <ArrowRight size={16} weight="bold" aria-hidden="true" />
                  )}
                  <span>{loginLoading ? 'Signing in with Google…' : 'Sign In with Google'}</span>
                </button>
              </div>
            </div>
          </section>

          {/* ── FOOTER ─────────────────────────────────────────────── */}
          <footer className="border-t border-[#f4f1ea]/[0.08] px-4 sm:px-6 md:px-12 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6b736b]">
            <div className="flex items-center gap-2.5">
              <Image src="/icon.png" alt="Decode Logo" width={16} height={16} className="object-cover rounded opacity-70" />
              <span className="font-serif text-sm text-[#9ca39b]">Decode</span>
              <span>•</span>
              <span className="font-mono text-[10px] uppercase tracking-wider">Biochemical Health Intelligence</span>
            </div>

            <p className="text-center sm:text-right">
              For informational and educational purposes only. Not intended as medical diagnosis or advice.
            </p>
          </footer>
        </div>
      </MotionConfig>
    </LazyMotion>
  )
}
