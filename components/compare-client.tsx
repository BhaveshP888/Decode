"use client";

import { useState, useEffect } from "react";
import {
  LazyMotion,
  domAnimation,
  m,
  AnimatePresence,
  MotionConfig,
} from "motion/react";
import Navbar from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Scales,
  Trophy,
  Plus,
  Trash,
  Warning,
  CheckCircle,
  Sparkle,
  ShieldCheck,
  ChartLineUp,
  Clock,
  CaretRight,
} from "@phosphor-icons/react";

interface ProductInput {
  id: string;
  name: string;
  ingredients: string;
}

interface ProductAnalysis {
  index: number;
  name: string;
  overallScore: number;
  additiveCount: number;
  highConcernCount: number;
  moderateConcernCount: number;
  lowConcernCount: number;
  keyConcerns: string[];
  keyPros: string[];
  verdictNote: string;
}

interface ComparisonPoint {
  category: string;
  findings: string[];
}

export interface ComparisonReport {
  winnerIndex: number;
  winnerName: string;
  verdictHeadline: string;
  verdictSummary: string;
  products: ProductAnalysis[];
  comparisonPoints: ComparisonPoint[];
  bottomLineRecommendation: string;
  remainingToday?: number;
  totalAllowed?: number;
}

export interface SavedComparison {
  id: string;
  productNames: string[];
  verdict: string;
  winnerIndex: number | null;
  createdAt: string | Date;
  reportJson: unknown;
}

interface CompareClientProps {
  initialRemainingToday?: number;
  initialRecentComparisons?: SavedComparison[];
}

const PRESETS = [
  {
    title: "Oat Milk vs Almond Milk",
    products: [
      {
        id: "p1",
        name: "Commercial Oat Milk",
        ingredients:
          "Oat Base (Water, Oats 10%), Rapeseed Oil, Dipotassium Phosphate, Calcium Carbonate, Tricalcium Phosphate, Sea Salt, Gellan Gum, Vitamin D2, Riboflavin, Vitamin B12",
      },
      {
        id: "p2",
        name: "Commercial Almond Milk",
        ingredients:
          "Almond Base (Water, Almonds 2.5%), Cane Sugar, Calcium Carbonate, Sea Salt, Potassium Citrate, Sunflower Lecithin, Gellan Gum, Locust Bean Gum, Vitamin E Acetate, Vitamin A Palmitate",
      },
    ],
  },
  {
    title: "Coke Zero vs Diet Coke",
    products: [
      {
        id: "p1",
        name: "Coca-Cola Zero Sugar",
        ingredients:
          "Carbonated Water, Caramel Color (E150d), Phosphoric Acid, Aspartame, Potassium Benzoate, Natural Flavors, Potassium Citrate, Acesulfame Potassium, Caffeine",
      },
      {
        id: "p2",
        name: "Diet Coke",
        ingredients:
          "Carbonated Water, Caramel Color (E150d), Aspartame, Phosphoric Acid, Potassium Benzoate, Natural Flavors, Citric Acid, Caffeine",
      },
    ],
  },
];

export default function CompareClient({
  initialRemainingToday,
  initialRecentComparisons,
}: CompareClientProps) {
  const [products, setProducts] = useState<ProductInput[]>([
    { id: "1", name: "", ingredients: "" },
    { id: "2", name: "", ingredients: "" },
  ]);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<ComparisonReport | null>(null);
  const [error, setError] = useState("");
  const [remainingToday, setRemainingToday] = useState<number | null>(
    initialRemainingToday ?? null
  );
  const [recentComparisons, setRecentComparisons] = useState<SavedComparison[]>(
    initialRecentComparisons ?? []
  );

  useEffect(() => {
    if (
      initialRemainingToday !== undefined &&
      initialRecentComparisons !== undefined
    ) {
      return;
    }

    async function fetchStatus() {
      try {
        const res = await fetch("/api/compare");
        if (res.ok) {
          const data = await res.json();
          setRemainingToday(data.remainingToday ?? 2);
          if (Array.isArray(data.recentComparisons)) {
            setRecentComparisons(data.recentComparisons);
          }
        }
      } catch {
        // Non-fatal
      }
    }
    fetchStatus();
  }, [initialRemainingToday, initialRecentComparisons]);

  const addSlot = () => {
    if (products.length >= 4) return;
    setProducts((prev) => [
      ...prev,
      { id: String(Date.now()), name: "", ingredients: "" },
    ]);
  };

  const removeSlot = (idx: number) => {
    if (products.length <= 2) return;
    setProducts((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateProduct = (idx: number, field: "name" | "ingredients", val: string) => {
    setProducts((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: val } : p))
    );
  };

  const loadPreset = (presetIdx: number) => {
    const preset = PRESETS[presetIdx];
    if (preset) {
      setProducts(
        preset.products.map((p, i) => ({
          id: String(i + 1),
          name: p.name,
          ingredients: p.ingredients,
        }))
      );
      setReport(null);
      setError("");
    }
  };

  const handleCompare = async () => {
    const invalidSlot = products.findIndex(
      (p) => !p.name.trim() || !p.ingredients.trim()
    );
    if (invalidSlot !== -1) {
      setError(
        `Please provide both a Product Name and Ingredients for Product #${invalidSlot + 1}.`
      );
      return;
    }

    setLoading(true);
    setError("");
    setReport(null);

    try {
      const res = await fetch("/api/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          products: products.map((p) => ({
            name: p.name.trim(),
            ingredients: p.ingredients.trim(),
          })),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to compare products");
      }

      setReport(data);
      if (typeof data.remainingToday === "number") {
        setRemainingToday(data.remainingToday);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-[100dvh] bg-[#080a09] bg-assay-grid text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
          <Navbar />

          <main className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-8">
            {/* Clinical Header */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#f4f1ea]/[0.08] pb-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
                  <Scales size={13} weight="bold" aria-hidden="true" />
                  <span>Decode Versus // Comparative Assay</span>
                </div>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-[#f4f1ea] leading-[1.02]">
                  Side-by-side <span className="italic text-emerald-400">Assay.</span>
                </h1>
                <p className="text-[#9ca39b] text-sm sm:text-base leading-relaxed">
                  Compare 2 to 4 packaged products simultaneously across additive burden, artificial dyes, and label cleanliness.
                </p>
              </div>

              {/* Daily Quota Readout */}
              <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] px-5 py-3.5 flex items-center gap-4 shrink-0">
                <div className="w-10 h-10 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.08] flex items-center justify-center text-emerald-400">
                  <Clock size={18} aria-hidden="true" />
                </div>
                <div>
                  <div className="font-mono text-[10px] text-[#6b736b] font-medium uppercase tracking-[0.14em]">
                    Daily Allowance
                  </div>
                  <div className="text-sm font-semibold text-[#f4f1ea] tabular-nums">
                    {remainingToday !== null ? (
                      <>
                        <span className="font-mono text-emerald-400">{remainingToday}</span> / 2 remaining today
                      </>
                    ) : (
                      "2 / 2 remaining"
                    )}
                  </div>
                </div>
              </div>
            </header>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#6b736b]">
                Quick presets:
              </span>
              {PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => loadPreset(idx)}
                  className="px-3.5 h-8 rounded-lg bg-[#101311] hover:bg-[#161b18] border border-[#f4f1ea]/[0.08] text-[#9ca39b] hover:text-[#f4f1ea] transition-colors text-xs font-medium cursor-pointer"
                >
                  {preset.title}
                </button>
              ))}
            </div>

            {/* Product Input Cards */}
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {products.map((p, idx) => (
                  <m.div
                    key={p.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, delay: idx * 0.04 }}
                    className="rounded-2xl border border-[#f4f1ea]/[0.09] bg-[#101311] p-5 space-y-4 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]"
                  >
                    <div className="flex items-center justify-between border-b border-[#f4f1ea]/[0.06] pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-[#080a09] border border-emerald-500/30 font-mono text-xs font-bold text-emerald-400 flex items-center justify-center tabular-nums">
                          {idx + 1}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em]">
                          Specimen #{idx + 1}
                        </span>
                      </div>

                      {products.length > 2 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Remove specimen ${idx + 1}`}
                          onClick={() => removeSlot(idx)}
                          className="h-8 w-8 p-0 text-[#6b736b] hover:text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                        >
                          <Trash size={14} aria-hidden="true" />
                        </Button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor={`product-name-${p.id}`}
                          className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em] block mb-1.5"
                        >
                          Product Name / Brand
                        </label>
                        <input
                          id={`product-name-${p.id}`}
                          type="text"
                          placeholder="e.g. Silk Almond Milk"
                          value={p.name}
                          onChange={(e) => updateProduct(idx, "name", e.target.value)}
                          className="w-full h-10 px-3.5 bg-[#080a09] border border-[#f4f1ea]/[0.09] rounded-xl text-xs sm:text-sm text-[#f4f1ea] placeholder:text-[#6b736b] focus:outline-none focus:border-emerald-500/45 transition-colors"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`product-ingredients-${p.id}`}
                          className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em] block mb-1.5"
                        >
                          Ingredients List
                        </label>
                        <Textarea
                          id={`product-ingredients-${p.id}`}
                          placeholder="e.g. Water, Almonds, Cane Sugar, Gellan Gum..."
                          value={p.ingredients}
                          onChange={(e) => updateProduct(idx, "ingredients", e.target.value)}
                          className="min-h-[112px] max-h-[260px] bg-[#080a09] border-[#f4f1ea]/[0.09] text-[#f4f1ea] placeholder:text-[#6b736b] focus-visible:border-emerald-500/45 focus-visible:ring-emerald-500/20 text-xs sm:text-sm rounded-xl resize-none p-3.5"
                        />
                      </div>
                    </div>
                  </m.div>
                ))}
              </div>

              {/* Action Row */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-1">
                <div>
                  {products.length < 4 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addSlot}
                      className="rounded-xl h-10 px-4 bg-[#101311] border-[#f4f1ea]/[0.1] hover:bg-[#161b18] text-[#f4f1ea] text-xs gap-1.5 cursor-pointer"
                    >
                      <Plus size={14} weight="bold" aria-hidden="true" />
                      <span>Add Another Specimen ({products.length}/4)</span>
                    </Button>
                  )}
                </div>

                <Button
                  type="button"
                  onClick={handleCompare}
                  disabled={loading || (remainingToday !== null && remainingToday <= 0)}
                  className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-[#080a09] rounded-xl h-12 px-8 font-semibold transition-all active:scale-[0.98] shadow-[0_0_25px_-6px_rgba(52,211,153,0.38)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
                      <span>Evaluating Chemical Profiles…</span>
                    </>
                  ) : (
                    <>
                      <Sparkle size={16} weight="bold" aria-hidden="true" />
                      <span>Compare Specimens</span>
                    </>
                  )}
                </Button>
              </div>

              <AnimatePresence>
                {error && (
                  <m.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                  >
                    <Alert className="bg-rose-500/10 border-rose-500/30 text-rose-200 rounded-xl">
                      <Warning size={16} aria-hidden="true" />
                      <AlertTitle className="font-semibold text-sm">Comparison Notice</AlertTitle>
                      <AlertDescription className="text-xs mt-1">{error}</AlertDescription>
                    </Alert>
                  </m.div>
                )}
              </AnimatePresence>
            </div>

            {/* ── Comparison Results ───────────────────────────────── */}
            <AnimatePresence mode="wait">
              {report && (
                <m.div
                  key="comparison-report"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="space-y-8 pt-4"
                >
                  {/* Winner Dossier Hero */}
                  <div className="rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-[#101311] to-emerald-950/25 p-6 sm:p-8 relative overflow-hidden">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                      <div className="space-y-2.5 max-w-2xl">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-mono text-[11px] font-semibold uppercase tracking-wider">
                          <Trophy size={14} weight="fill" aria-hidden="true" />
                          <span>Winner: {report.winnerName}</span>
                        </div>
                        <h3 className="font-serif text-3xl sm:text-4xl text-[#f4f1ea] tracking-tight leading-tight">
                          {report.verdictHeadline}
                        </h3>
                        <p className="text-[#9ca39b] text-xs sm:text-sm leading-relaxed whitespace-pre-line pt-1">
                          {report.verdictSummary}
                        </p>
                      </div>

                      <div className="text-center bg-[#080a09] border border-emerald-500/35 rounded-2xl p-6 shrink-0 w-full md:w-48">
                        <span className="font-mono text-[10px] font-semibold text-[#6b736b] uppercase tracking-[0.14em] block">
                          Winning Score
                        </span>
                        <div className="font-mono text-5xl font-bold text-emerald-400 tracking-tight my-1.5 tabular-nums">
                          {report.products[report.winnerIndex]?.overallScore ?? 0}
                          <span className="text-base text-[#6b736b]">/10</span>
                        </div>
                        <span className="text-[11px] text-[#9ca39b] font-medium">
                          Cleanest Formulation
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Product Breakdown Scorecards */}
                  <div>
                    <h4 className="font-mono text-xs font-semibold text-[#9ca39b] uppercase tracking-[0.16em] mb-4 flex items-center gap-2">
                      <ChartLineUp size={15} className="text-emerald-400" aria-hidden="true" />
                      <span>Side-by-side Formulation Breakdown</span>
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {report.products.map((prod, i) => {
                        const isWinner = i === report.winnerIndex;
                        return (
                          <div
                            key={i}
                            className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 ${
                              isWinner
                                ? "border-emerald-500/40 bg-[#101311] shadow-[0_0_24px_-8px_rgba(16,185,129,0.2)]"
                                : "border-[#f4f1ea]/[0.08] bg-[#101311]"
                            }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-sm text-[#f4f1ea] truncate">
                                  {prod.name}
                                </span>
                                {isWinner && (
                                  <Badge className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 font-mono text-[10px] uppercase">
                                    Winner
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                <div className="font-mono text-3xl font-bold text-[#f4f1ea] tracking-tight tabular-nums">
                                  {prod.overallScore}
                                  <span className="text-xs text-[#6b736b]">/10</span>
                                </div>
                                <div className="flex-1 h-1.5 bg-[#080a09] rounded-full overflow-hidden border border-[#f4f1ea]/[0.05]">
                                  <div
                                    style={{ width: `${prod.overallScore * 10}%` }}
                                    className={`h-full ${
                                      prod.overallScore >= 7
                                        ? "bg-emerald-500"
                                        : prod.overallScore >= 4
                                        ? "bg-amber-500"
                                        : "bg-rose-500"
                                    }`}
                                  />
                                </div>
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-[#9ca39b] border-t border-[#f4f1ea]/[0.07] pt-2.5">
                                <span>Additives:</span>
                                <span className="font-mono font-semibold text-[#f4f1ea] tabular-nums">
                                  {prod.additiveCount}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-[#9ca39b]">
                                <span>High Concerns:</span>
                                <span className="font-mono font-semibold text-rose-400 tabular-nums">
                                  {prod.highConcernCount}
                                </span>
                              </div>

                              {prod.keyPros?.length > 0 && (
                                <div className="space-y-1 text-[11px]">
                                  <span className="font-mono text-[10px] font-semibold text-emerald-400 uppercase tracking-wider block">
                                    Positives
                                  </span>
                                  <ul className="list-disc list-inside text-[#9ca39b] space-y-0.5 pl-0.5">
                                    {prod.keyPros.slice(0, 2).map((pro, idx) => (
                                      <li key={idx} className="line-clamp-2">
                                        {pro}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {prod.keyConcerns?.length > 0 && (
                                <div className="space-y-1 text-[11px]">
                                  <span className="font-mono text-[10px] font-semibold text-rose-400 uppercase tracking-wider block">
                                    Watchouts
                                  </span>
                                  <ul className="list-disc list-inside text-[#9ca39b] space-y-0.5 pl-0.5">
                                    {prod.keyConcerns.slice(0, 2).map((con, idx) => (
                                      <li key={idx} className="line-clamp-2">
                                        {con}
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>

                            <div className="border-t border-[#f4f1ea]/[0.07] pt-3">
                              <p className="text-[11px] text-[#9ca39b] italic leading-relaxed">
                                &quot;{prod.verdictNote}&quot;
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Categorical Matrix */}
                  {report.comparisonPoints?.length > 0 && (
                    <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden">
                      <div className="p-5 sm:p-6 border-b border-[#f4f1ea]/[0.07] bg-[#161b18]">
                        <h4 className="font-semibold text-[#f4f1ea] text-sm flex items-center gap-2">
                          <ShieldCheck size={16} className="text-emerald-400" aria-hidden="true" />
                          <span>Category-by-Category Analysis</span>
                        </h4>
                      </div>

                      <div className="divide-y divide-[#f4f1ea]/[0.06]">
                        {report.comparisonPoints.map((point, idx) => (
                          <div key={idx} className="p-5 space-y-3">
                            <span className="font-mono text-[11px] font-semibold text-emerald-400 uppercase tracking-[0.14em] block">
                              {point.category}
                            </span>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs text-[#f4f1ea]/90">
                              {point.findings?.map((finding, fIdx) => (
                                <div
                                  key={fIdx}
                                  className="p-3.5 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07] space-y-1"
                                >
                                  <span className="font-mono text-[10px] font-semibold text-[#6b736b] block">
                                    {report.products[fIdx]?.name || `Product ${fIdx + 1}`}
                                  </span>
                                  <p className="leading-relaxed text-[#9ca39b]">{finding}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bottom Line */}
                  <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle size={20} weight="fill" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-[#f4f1ea]">
                        Bottom-Line Recommendation
                      </h4>
                      <p className="text-xs sm:text-sm text-[#9ca39b] leading-relaxed">
                        {report.bottomLineRecommendation}
                      </p>
                    </div>
                  </div>
                </m.div>
              )}
            </AnimatePresence>

            {/* Recent Comparisons (Accessible Buttons) */}
            {recentComparisons.length > 0 && (
              <section className="border-t border-[#f4f1ea]/[0.08] pt-8 space-y-4">
                <h4 className="font-mono text-xs font-semibold text-[#9ca39b] uppercase tracking-[0.16em] flex items-center gap-2">
                  <Clock size={14} className="text-emerald-400" aria-hidden="true" />
                  <span>Past Comparisons</span>
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {recentComparisons.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (c.reportJson && typeof c.reportJson === "object") {
                          setReport(c.reportJson as ComparisonReport);
                          window.scrollTo({ top: 360, behavior: "smooth" });
                        }
                      }}
                      className="w-full text-left rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] hover:border-emerald-500/35 hover:bg-[#161b18] p-4 transition-colors cursor-pointer flex items-center justify-between gap-4 group"
                    >
                      <div className="space-y-1 min-w-0">
                        <span className="text-xs sm:text-sm font-semibold text-[#f4f1ea] truncate block">
                          {c.productNames.join(" vs ")}
                        </span>
                        <p className="text-xs text-[#9ca39b] line-clamp-1">
                          {c.verdict || "View comparison outcome"}
                        </p>
                        <span className="font-mono text-[10px] text-[#6b736b] block">
                          {new Date(c.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div className="w-8 h-8 rounded-lg bg-[#080a09] border border-[#f4f1ea]/[0.08] flex items-center justify-center text-[#6b736b] group-hover:text-emerald-400 group-hover:border-emerald-500/30 transition-colors shrink-0">
                        <CaretRight size={13} aria-hidden="true" />
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </main>
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
