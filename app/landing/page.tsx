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
  ArrowRight,
  ArrowDown,
  Camera,
  Scales,
  ShieldWarning,
  ChatCircleDots,
  Warning,
  CheckCircle,
} from '@phosphor-icons/react'

function NavBar({ onLogin, loading }: { onLogin: () => void; loading: boolean }) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-[#f4f1ea]/[0.08] bg-[#080a09]/92 backdrop-blur-md">
      <nav
        aria-label="Primary navigation"
        className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 md:px-10 h-16"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg border border-emerald-500/25 bg-[#101311] flex items-center justify-center overflow-hidden">
            <Image src="/icon.png" alt="Decode Logo" width={28} height={28} className="object-cover" />
          </div>
          <span className="font-serif text-xl text-[#f4f1ea] tracking-tight leading-none">
            Decode
          </span>
        </div>

        <div className="hidden md:flex items-center gap-7 text-xs font-medium text-[#9ca39b]">
          <a href="#example" className="hover:text-[#f4f1ea] transition-colors">
            Live example
          </a>
          <a href="#capabilities" className="hover:text-[#f4f1ea] transition-colors">
            How it works
          </a>
          <a href="#exposure" className="hover:text-[#f4f1ea] transition-colors">
            Exposure tracking
          </a>
        </div>

        <button
          id="nav-login-btn"
          type="button"
          onClick={onLogin}
          disabled={loading}
          className="flex items-center gap-2 px-4 h-9 rounded-lg bg-[#f4f1ea] text-[#080a09] text-xs sm:text-sm font-semibold hover:bg-white transition-colors disabled:opacity-60 cursor-pointer"
        >
          {loading ? (
            <span className="w-3.5 h-3.5 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
          ) : (
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          )}
          <span>{loading ? 'Signing in…' : 'Open app'}</span>
        </button>
      </nav>
    </header>
  )
}

function LabelComparisonCard() {
  const [viewMode, setViewMode] = useState<'front' | 'ingredients'>('ingredients')

  return (
    <div className="rounded-2xl border border-[#f4f1ea]/[0.1] bg-[#101311] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#f4f1ea]/[0.08] bg-[#141815] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#9ca39b] block">
            Sample label
          </span>
          <span className="text-xs sm:text-sm font-medium text-[#f4f1ea] truncate block">
            Citrus Zero Energy Drink (355 ml)
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Label comparison view"
          className="flex items-center gap-1 p-1 bg-[#080a09] rounded-lg border border-[#f4f1ea]/[0.08] text-xs shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'front'}
            onClick={() => setViewMode('front')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              viewMode === 'front'
                ? 'bg-[#1a201c] text-[#f4f1ea] font-medium'
                : 'text-[#9ca39b] hover:text-[#f4f1ea]'
            }`}
          >
            Front of pack
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'ingredients'}
            onClick={() => setViewMode('ingredients')}
            className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
              viewMode === 'ingredients'
                ? 'bg-emerald-500/15 text-emerald-300 font-medium'
                : 'text-[#9ca39b] hover:text-emerald-300'
            }`}
          >
            What&apos;s inside
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-6 min-h-[330px] flex flex-col justify-between">
        <AnimatePresence mode="wait">
          {viewMode === 'front' ? (
            <m.div
              key="front"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-5"
            >
              <div className="space-y-2">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b736b]">
                  Printed on the front
                </p>
                <p className="font-serif text-2xl sm:text-3xl text-[#f4f1ea] leading-snug">
                  &ldquo;Zero sugar, natural citrus flavor, and B-vitamins for clean daily focus.&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07]">
                  <span className="block font-mono text-base font-semibold text-[#f4f1ea]">0g</span>
                  <span className="text-[11px] text-[#9ca39b]">Added sugar</span>
                </div>
                <div className="p-3 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07]">
                  <span className="block font-mono text-base font-semibold text-emerald-300">Natural</span>
                  <span className="text-[11px] text-[#9ca39b]">Citrus flavor</span>
                </div>
                <div className="p-3 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07]">
                  <span className="block font-mono text-base font-semibold text-[#f4f1ea]">B3 · B6</span>
                  <span className="text-[11px] text-[#9ca39b]">Added vitamins</span>
                </div>
              </div>

              <p className="text-xs text-[#9ca39b] leading-relaxed border-t border-[#f4f1ea]/[0.07] pt-4">
                Front-of-pack claims highlight what was left out (sugar) while skipping the preservatives and sweeteners listed on the back.
              </p>
            </m.div>
          ) : (
            <m.div
              key="ingredients"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#f4f1ea]/[0.07] pb-3.5">
                <div>
                  <span className="font-mono text-[10px] text-[#9ca39b] uppercase tracking-[0.14em]">
                    Safety Score
                  </span>
                  <div className="flex items-baseline gap-1 mt-0.5 tabular-nums">
                    <span className="font-mono text-3xl font-bold text-rose-400">3.4</span>
                    <span className="font-mono text-xs text-[#6b736b]">/ 10</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-rose-500/12 border border-rose-500/30 font-mono text-[11px] font-medium text-rose-300">
                  2 flags found
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-rose-500/[0.07] border border-rose-500/25 flex items-start gap-2.5">
                  <Warning size={16} className="text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#f4f1ea]">Sodium Benzoate</span>
                      <span className="font-mono text-[10px] text-rose-300">E211</span>
                    </div>
                    <p className="text-xs text-[#9ca39b] mt-0.5 leading-relaxed">
                      Preservative. Can form trace benzene when stored warm alongside citric or ascorbic acid.
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/[0.07] border border-amber-500/25 flex items-start gap-2.5">
                  <Warning size={16} className="text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#f4f1ea]">Acesulfame K</span>
                      <span className="font-mono text-[10px] text-amber-300">E950</span>
                    </div>
                    <p className="text-xs text-[#9ca39b] mt-0.5 leading-relaxed">
                      Artificial sweetener used in place of sugar; often paired with sucralose to mask bitter aftertaste.
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-xs text-emerald-300/90 pt-1">
                Tip: Plain sparkling water with fresh citrus avoids synthetic preservatives altogether.
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

const CAPABILITIES = [
  {
    num: '01',
    icon: Camera,
    title: 'Works from a photo, barcode, or pasted text',
    description:
      'Barcodes miss regional snacks, foil pouches, and pharmacy boxes. Snap a photo directly and Decode reads every ingredient line—even on curved packaging.',
  },
  {
    num: '02',
    icon: ShieldWarning,
    title: 'Your allergies override every score',
    description:
      'Save allergens, diet preferences, and health conditions once. Even if a snack scores 9/10 overall, a peanut or gluten match triggers a top-of-page alert.',
  },
  {
    num: '03',
    icon: Scales,
    title: 'Compare up to four products side by side',
    description:
      'Put competing cereals, sauces, or protein bars next to each other to see which one has fewer dyes, gums, and ultra-processed fillers.',
  },
  {
    num: '04',
    icon: ChatCircleDots,
    title: 'Ask Health Guru in plain English',
    description:
      'Check why an E-number is flagged, ask about food-drug interactions like grapefruit and statins, and review answers backed by EFSA and FDA safety references.',
  },
] as const

export default function LandingPage() {
  const [loginLoading, setLoginLoading] = useState(false)

  const handleLogin = async () => {
    if (loginLoading) return
    setLoginLoading(true)
    try {
      const supabase = createClient()
      await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
    } catch {
      setLoginLoading(false)
    }
  }

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-[100dvh] bg-[#080a09] text-[#f4f1ea] selection:bg-emerald-500/25 overflow-x-hidden">
          <NavBar onLogin={handleLogin} loading={loginLoading} />

          {/* Hero */}
          <section
            id="example"
            className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 pt-28 pb-16 sm:pt-32 sm:pb-24"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
                  Food &amp; medicine label checker
                </p>

                <h1 className="font-serif text-5xl sm:text-6xl lg:text-[4.25rem] tracking-tight text-[#f4f1ea] leading-[1.01]">
                  Know what&apos;s inside <br className="hidden sm:inline" />
                  every <span className="italic text-emerald-400">package.</span>
                </h1>

                <p className="text-[#9ca39b] text-base sm:text-lg leading-relaxed max-w-lg">
                  Snap a label photo, scan a barcode, or paste an ingredient list. Decode translates E-numbers, hidden allergens, and inactive pill ingredients into clear English.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    id="hero-login-btn"
                    type="button"
                    onClick={handleLogin}
                    disabled={loginLoading}
                    className="inline-flex items-center gap-2.5 px-6 h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080a09] font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {loginLoading ? (
                      <span className="w-4 h-4 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
                    ) : (
                      <ArrowRight size={16} weight="bold" aria-hidden="true" />
                    )}
                    <span>{loginLoading ? 'Signing in with Google…' : 'Start scanning'}</span>
                  </button>

                  <a
                    href="#capabilities"
                    className="inline-flex items-center gap-1.5 px-3 h-12 text-sm text-[#9ca39b] hover:text-[#f4f1ea] transition-colors"
                  >
                    <span>How it works</span>
                    <ArrowDown size={14} aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <LabelComparisonCard />
              </div>
            </div>
          </section>

          {/* Editorial Capability Index */}
          <section
            id="capabilities"
            className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-16 sm:py-20 border-t border-[#f4f1ea]/[0.08]"
          >
            <div className="max-w-xl mb-10 space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-400">
                Built for the grocery aisle
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-[#f4f1ea] tracking-tight">
                Plain answers instead of fine print.
              </h2>
            </div>

            <div className="divide-y divide-[#f4f1ea]/[0.08] border-y border-[#f4f1ea]/[0.08]">
              {CAPABILITIES.map((item) => {
                const Icon = item.icon
                return (
                  <div
                    key={item.num}
                    className="py-6 sm:py-7 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-start"
                  >
                    <div className="md:col-span-5 flex items-center gap-3">
                      <span className="font-mono text-xs text-[#6b736b] tabular-nums">
                        {item.num}
                      </span>
                      <Icon size={18} className="text-emerald-400 shrink-0" aria-hidden="true" />
                      <h3 className="font-semibold text-base text-[#f4f1ea]">
                        {item.title}
                      </h3>
                    </div>
                    <p className="md:col-span-7 text-sm text-[#9ca39b] leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Exposure & Weekly Reset */}
          <section
            id="exposure"
            className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-16 sm:py-20"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-amber-300">
                  Long-term patterns
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl text-[#f4f1ea] tracking-tight leading-[1.08]">
                  Notice what shows up <span className="italic text-emerald-400">every week.</span>
                </h2>
                <p className="text-sm sm:text-base text-[#9ca39b] leading-relaxed">
                  One snack bar doesn&apos;t tell the whole story. Decode keeps a simple log of your past scans so you can spot repeated emulsifiers, artificial dyes, and preservatives—and get practical whole-food swaps.
                </p>
                <ul className="space-y-2.5 pt-2 text-sm text-[#f4f1ea]/90">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle size={17} weight="fill" className="text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>See which additives appear most across your past scans</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle size={17} weight="fill" className="text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Generate a 7-day reset plan with simple pantry swaps</span>
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-[#f4f1ea]/[0.08] pb-3.5">
                    <span className="text-sm font-semibold text-[#f4f1ea]">
                      Sample Weekly Exposure
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#6b736b]">
                      Example log
                    </span>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#f4f1ea]">
                          Emulsifiers (Carrageenan &amp; Polysorbate 80)
                        </span>
                        <span className="font-mono text-rose-400 font-semibold tabular-nums">5×</span>
                      </div>
                      <div className="w-full h-2 bg-[#080a09] rounded-full overflow-hidden">
                        <div className="h-full bg-rose-500 rounded-full w-[78%]" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#f4f1ea]">
                          Preservatives (Sodium Benzoate &amp; Sorbates)
                        </span>
                        <span className="font-mono text-amber-400 font-semibold tabular-nums">3×</span>
                      </div>
                      <div className="w-full h-2 bg-[#080a09] rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full w-[50%]" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[#f4f1ea]">Whole-Food Staples</span>
                        <span className="font-mono text-emerald-400 font-semibold tabular-nums">12×</span>
                      </div>
                      <div className="w-full h-2 bg-[#080a09] rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full w-[90%]" />
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#9ca39b] border-t border-[#f4f1ea]/[0.07] pt-3.5 leading-relaxed">
                    Swap note: Switching to single-ingredient oat or almond milk cuts emulsifier exposure cleanly.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Closing CTA */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-16 sm:py-20 border-t border-[#f4f1ea]/[0.08]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h2 className="font-serif text-3xl sm:text-4xl text-[#f4f1ea] tracking-tight">
                  Check your next grocery or medicine label in seconds.
                </h2>
                <p className="text-sm text-[#9ca39b]">
                  Sign in with Google to save your allergy profile and scan history.
                </p>
              </div>

              <button
                id="bottom-login-btn"
                type="button"
                onClick={handleLogin}
                disabled={loginLoading}
                className="inline-flex items-center justify-center gap-2.5 px-7 h-12 rounded-xl bg-[#f4f1ea] text-[#080a09] font-semibold text-sm hover:bg-white transition-colors disabled:opacity-60 shrink-0 cursor-pointer"
              >
                {loginLoading ? (
                  <span className="w-4 h-4 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
                ) : (
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                )}
                <span>{loginLoading ? 'Signing in with Google…' : 'Sign in with Google'}</span>
              </button>
            </div>
          </section>

          {/* Footer */}
          <footer className="border-t border-[#f4f1ea]/[0.08]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6b736b]">
              <div className="flex items-center gap-2">
                <Image src="/icon.png" alt="Decode Logo" width={18} height={18} className="rounded" />
                <span className="font-serif text-sm text-[#f4f1ea]">Decode</span>
              </div>
              <span>Ingredient safety checks grounded in EFSA &amp; FDA references</span>
            </div>
          </footer>
        </div>
      </MotionConfig>
    </LazyMotion>
  )
}
