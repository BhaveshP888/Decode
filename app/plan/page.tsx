"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Warning,
  Leaf,
  ArrowsLeftRight,
  CalendarCheck,
  CircleNotch,
  ArrowRight,
  Sparkle,
} from "@phosphor-icons/react";
import Navbar from "@/components/navbar";
import { Button } from "@/components/ui/button";

interface NutrientItem {
  nutrient: string;
  reason: string;
  foodSources: string[];
}

interface SimpleSwap {
  avoid: string;
  replaceWith: string;
}

interface Plan {
  weekOf?: string;
  message?: string;
  nutrientsToIncrease?: NutrientItem[];
  simpleSwaps?: SimpleSwap[];
  topConcerns?: string[];
}

export default function WeeklyPlanPage() {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchPlan = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/weekly-plan");
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to generate plan");
      }
      const data = await res.json();
      setPlan(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#080a09] bg-assay-grid text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-8">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.08] pb-6">
          <div className="space-y-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-400 flex items-center gap-1.5">
              <CalendarCheck size={13} weight="bold" aria-hidden="true" />
              <span>Counter-Additive Protocol</span>
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-[#f4f1ea] leading-[1.02]">
              Weekly <span className="italic text-emerald-400">Counter-Plan.</span>
            </h1>
            <p className="text-[#9ca39b] text-sm sm:text-base max-w-2xl leading-relaxed">
              Synthesized from your recurring additive exposures: practical food counters, protective nutrients, and direct pantry replacements.
            </p>
          </div>

          {!loading && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                onClick={fetchPlan}
                className="h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080a09] font-semibold px-5 text-xs sm:text-sm gap-2 shadow-[0_0_24px_-6px_rgba(52,211,153,0.4)] cursor-pointer"
              >
                <Sparkle size={15} weight="fill" aria-hidden="true" />
                <span>{plan ? "Refresh Counter-Plan" : "Generate My Plan"}</span>
              </Button>
            </div>
          )}
        </header>

        {loading && (
          <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] py-20 px-6 flex flex-col items-center justify-center space-y-4 text-emerald-400">
            <CircleNotch size={42} className="animate-spin" aria-hidden="true" />
            <div className="text-center space-y-1">
              <p className="text-sm font-medium text-[#f4f1ea]">
                Analyzing cumulative additive exposures…
              </p>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#6b736b]">
                Querying top 20 exposure records &amp; mitigating nutrients
              </p>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              <Warning size={20} className="text-rose-400 shrink-0" weight="fill" aria-hidden="true" />
              <p>{error}</p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-emerald-300 hover:text-emerald-200 shrink-0"
            >
              <span>Decode a product</span>
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        )}

        {!plan && !loading && !error && (
          <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <Leaf size={22} weight="duotone" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-serif text-2xl text-[#f4f1ea]">
                Ready to build this week&apos;s <span className="italic text-emerald-400">counter-protocol</span>
              </h2>
              <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                Decode evaluates your top recurring additives from past scans and recommends whole foods, counter-nutrients, and cleaner replacements.
              </p>
            </div>
          </div>
        )}

        {plan && !loading && (
          <div className="space-y-6">
            {/* Protocol Overview */}
            <section className="rounded-2xl border border-emerald-500/25 bg-[#101311] p-6 sm:p-7 space-y-2 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-400 block">
                Active Focus
              </span>
              <h2 className="font-serif text-3xl text-[#f4f1ea] tracking-tight">
                {plan.weekOf || "This Week's Focus"}
              </h2>
              <p className="text-sm text-[#9ca39b] leading-relaxed max-w-3xl">{plan.message}</p>
            </section>

            {/* Nutrients + Swaps Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <section className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#f4f1ea]/[0.07] bg-[#161b18] flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-[#f4f1ea] flex items-center gap-2">
                      <Leaf size={17} className="text-emerald-400" weight="fill" aria-hidden="true" />
                      <span>Nutrients to Increase</span>
                    </h3>
                    <p className="text-[11px] text-[#9ca39b] mt-0.5">
                      Targeted dietary counters for logged additives
                    </p>
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  {plan.nutrientsToIncrease?.map((item: NutrientItem, i: number) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl bg-[#080a09] border border-emerald-500/25 space-y-1.5"
                    >
                      <h4 className="font-semibold text-sm text-emerald-300">{item.nutrient}</h4>
                      <p className="text-xs text-[#9ca39b] leading-relaxed">{item.reason}</p>
                      <div className="text-xs text-[#6b736b] pt-1">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#f4f1ea]/80 mr-1.5">
                          Sources:
                        </span>
                        <span className="text-[#9ca39b]">{item.foodSources?.join(", ")}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden">
                <div className="px-5 py-4 border-b border-[#f4f1ea]/[0.07] bg-[#161b18]">
                  <h3 className="text-sm font-semibold text-[#f4f1ea] flex items-center gap-2">
                    <ArrowsLeftRight size={17} className="text-amber-400" aria-hidden="true" />
                    <span>Pantry &amp; Product Swaps</span>
                  </h3>
                  <p className="text-[11px] text-[#9ca39b] mt-0.5">
                    Direct cleaner replacements for recurring items
                  </p>
                </div>

                <div className="p-5 space-y-3">
                  {plan.simpleSwaps?.map((swap: SimpleSwap, i: number) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07]"
                    >
                      <div className="text-rose-400 line-through text-xs sm:text-sm flex-1 min-w-0">
                        {swap.avoid}
                      </div>
                      <ArrowsLeftRight size={15} className="text-[#6b736b] shrink-0" aria-hidden="true" />
                      <div className="text-emerald-300 text-xs sm:text-sm font-medium flex-1 min-w-0 text-right">
                        {swap.replaceWith}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Watchouts */}
            <section className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#f4f1ea]/[0.07] bg-[#161b18]">
                <h3 className="text-sm font-semibold text-[#f4f1ea] flex items-center gap-2">
                  <Warning size={17} className="text-amber-400" weight="fill" aria-hidden="true" />
                  <span>Top Exposure Concerns to Watch</span>
                </h3>
              </div>
              <div className="p-5">
                <ul className="space-y-2.5">
                  {plan.topConcerns?.map((concern: string, i: number) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#f4f1ea]/90">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                      <span className="leading-relaxed">{concern}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
