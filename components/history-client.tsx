"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import {
  LazyMotion,
  domAnimation,
  m,
  AnimatePresence,
  MotionConfig,
} from "motion/react";
import { Badge } from "@/components/ui/badge";
import {
  filterExposureItems,
  filterScanHistory,
  getScoreRiskTier,
  type ExposureItemRecord,
  type ExposureRiskFilter,
  type ExposureScanRecord,
  type ExposureTelemetry,
} from "@/lib/exposure";
import {
  ShieldCheck,
  ChartLineUp,
  CaretDown,
  Info,
  X,
  Camera,
  Barcode,
  Flask,
  ArrowRight,
  Clock,
  Warning,
  CheckCircle,
  MagnifyingGlass,
  Flame,
  CalendarBlank,
  Sparkle,
  WarningOctagon,
} from "@phosphor-icons/react";

// --- Types ---

export type DBScan = ExposureScanRecord;

interface ScanIngredient {
  name: string;
  normalisedName: string;
  origin?: string;
  category?: string;
  pros?: string[];
  cons?: string[];
  longTermEffects?: {
    positive?: string[];
    negative?: string[];
  };
  riskLevel?: "low" | "moderate" | "high";
  counter?: {
    needed?: boolean;
    nutrients?: string[];
    suggestions?: string[];
  };
  didYouKnow?: string;
  allergenConflict?: boolean;
}

interface ScanResult {
  overallScore: number;
  summary: string;
  scoreBreakdown: {
    highConcernCount: number;
    moderateConcernCount: number;
    lowConcernCount: number;
    biggestConcern: string;
    easiestFix: string;
  };
  allergenAlert?: {
    hasConflict: boolean;
    conflictingAllergens: string[];
  };
  ingredients: ScanIngredient[];
}

interface HistoryClientProps {
  scans: ExposureScanRecord[];
  exposures: ExposureItemRecord[];
  telemetry: ExposureTelemetry;
}

// --- Helpers ---

function formatRelativeDate(dateInput: Date | string): string {
  const date = new Date(dateInput);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function getTierStyles(tier: string) {
  switch (tier) {
    case "high":
      return {
        text: "text-rose-400",
        bg: "bg-rose-500/10",
        border: "border-rose-500/25",
        bar: "bg-rose-500",
        leftBorder: "border-l-4 border-l-rose-500/75",
      };
    case "moderate":
      return {
        text: "text-amber-400",
        bg: "bg-amber-500/10",
        border: "border-amber-500/25",
        bar: "bg-amber-500",
        leftBorder: "border-l-4 border-l-amber-500/75",
      };
    default:
      return {
        text: "text-emerald-400",
        bg: "bg-emerald-500/10",
        border: "border-emerald-500/25",
        bar: "bg-emerald-500",
        leftBorder: "border-l-4 border-l-emerald-500/75",
      };
  }
}

// --- Circular Safety Dial Sub-Component ---

function ModalSafetyDial({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 10) * circumference;

  const color =
    score >= 7 ? "#34d399" : score >= 4 ? "#fbbf24" : "#f87171";

  const tier =
    score >= 7
      ? {
          label: "Clean Profile",
          bg: "bg-emerald-500/10",
          text: "text-emerald-400",
          border: "border-emerald-500/20",
        }
      : score >= 4
      ? {
          label: "Moderate Caution",
          bg: "bg-amber-500/10",
          text: "text-amber-400",
          border: "border-amber-500/20",
        }
      : {
          label: "High Concern",
          bg: "bg-rose-500/10",
          text: "text-rose-400",
          border: "border-rose-500/20",
        };

  return (
    <div className="flex flex-col items-center justify-center p-6 text-center select-none">
      <div className="relative w-36 h-36 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 128 128">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.06)"
            strokeWidth="9"
          />
          <m.circle
            cx="64"
            cy="64"
            r={radius}
            fill="transparent"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-semibold mb-0.5">
            Purity Score
          </span>
          <div className="flex items-baseline gap-0.5">
            <span className="text-4xl font-heading font-bold text-white tracking-tight">
              {score.toFixed(1)}
            </span>
            <span className="text-sm text-zinc-500 font-medium">/10</span>
          </div>
        </div>
      </div>

      <div className="mt-4">
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${tier.bg} ${tier.text} ${tier.border}`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current" />
          {tier.label}
        </span>
      </div>
    </div>
  );
}

// --- Main History & Exposure Client Component ---

export default function HistoryClient({
  scans,
  exposures,
  telemetry,
}: HistoryClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<ExposureRiskFilter>("all");
  const [expandedExposureId, setExpandedExposureId] = useState<string | null>(null);
  const [showAllExposures, setShowAllExposures] = useState(false);
  const [visibleScanLimit, setVisibleScanLimit] = useState(10);

  const [selectedReport, setSelectedReport] = useState<ScanResult | null>(null);
  const [selectedProductName, setSelectedProductName] = useState<string>("");
  const [loadingReport, setLoadingReport] = useState(false);
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const reportCacheRef = useRef<Map<string, ScanResult>>(new Map());
  const activeScanIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    requestAnimationFrame(() => {
      if (active) setMounted(true);
    });
    return () => {
      active = false;
      setMounted(false);
    };
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setSelectedReport(null);
    }
  }, []);

  useEffect(() => {
    if (selectedReport) {
      window.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [selectedReport, handleKeyDown]);

  const filteredExposures = useMemo(
    () => filterExposureItems(exposures, searchQuery, riskFilter),
    [exposures, searchQuery, riskFilter]
  );

  const filteredScans = useMemo(
    () => filterScanHistory(scans, searchQuery, riskFilter),
    [scans, searchQuery, riskFilter]
  );

  const maxExposureCount = useMemo(
    () => exposures.reduce((max, item) => Math.max(max, item.exposureCount), 1),
    [exposures]
  );

  const displayedExposures = showAllExposures
    ? filteredExposures
    : filteredExposures.slice(0, 10);

  const displayedScans = filteredScans.slice(0, visibleScanLimit);

  const reconstructReport = (scan: ExposureScanRecord): ScanResult => {
    const ingredients = scan.ingredients.map((si) => {
      const ing = si.ingredient;
      return {
        name: ing.aliases?.[0] || ing.name,
        normalisedName: ing.name,
        origin: ing.origin ?? "",
        category: ing.category ?? "",
        pros: ing.pros ?? [],
        cons: ing.cons ?? [],
        longTermEffects: {
          positive: ing.longTermPos ?? [],
          negative: ing.longTermNeg ?? [],
        },
        riskLevel: (ing.riskLevel as "low" | "moderate" | "high") || "low",
        counter: {
          needed: ing.counterNeeded ?? false,
          nutrients: ing.counterNutrients ?? [],
          suggestions: ing.counterSuggestions ?? [],
        },
        didYouKnow: ing.didYouKnow ?? "",
      };
    });

    const highConcernCount = ingredients.filter((i) => i.riskLevel === "high").length;
    const moderateConcernCount = ingredients.filter((i) => i.riskLevel === "moderate").length;
    const lowConcernCount = ingredients.filter((i) => i.riskLevel === "low").length;
    const biggestConcern =
      ingredients.find((i) => i.riskLevel === "high")?.name ||
      ingredients.find((i) => i.riskLevel === "moderate")?.name ||
      "";

    return {
      overallScore: scan.overallScore,
      summary: scan.summary,
      scoreBreakdown: {
        highConcernCount,
        moderateConcernCount,
        lowConcernCount,
        biggestConcern,
        easiestFix: "",
      },
      ingredients,
    };
  };

  const extractParsedReport = (scan: ExposureScanRecord): ScanResult | null => {
    if (!scan.reportJson) return null;
    try {
      const parsed =
        typeof scan.reportJson === "string"
          ? JSON.parse(scan.reportJson)
          : scan.reportJson;
      if (parsed && Array.isArray((parsed as ScanResult).ingredients)) {
        return parsed as ScanResult;
      }
    } catch {
      // Fallback cleanly to lazy fetch or minimal reconstruction
    }
    return null;
  };

  const handleOpenReport = async (scan: ExposureScanRecord) => {
    const title = scan.productName || `${scan.rawInput.substring(0, 40)}...`;
    setSelectedProductName(title);
    setExpandedIdx(null);
    activeScanIdRef.current = scan.id;

    const cached = reportCacheRef.current.get(scan.id);
    if (cached) {
      setLoadingReport(false);
      setSelectedReport(cached);
      return;
    }

    const inlineReport = extractParsedReport(scan);
    if (inlineReport) {
      reportCacheRef.current.set(scan.id, inlineReport);
      setLoadingReport(false);
      setSelectedReport(inlineReport);
      return;
    }

    // Open modal immediately with summary baseline while full report loads on demand
    setSelectedReport(reconstructReport(scan));
    setLoadingReport(true);

    try {
      const res = await fetch(`/api/scans/${encodeURIComponent(scan.id)}`);
      if (!res.ok) return;
      const data = (await res.json()) as { scan?: ExposureScanRecord };
      if (!data.scan) return;

      const resolved = extractParsedReport(data.scan) ?? reconstructReport(data.scan);
      reportCacheRef.current.set(scan.id, resolved);
      if (activeScanIdRef.current === scan.id) {
        setSelectedReport(resolved);
      }
    } catch {
      // Non-fatal: keep reconstructed summary report visible
    } finally {
      if (activeScanIdRef.current === scan.id) {
        setLoadingReport(false);
      }
    }
  };

  const renderModalityBadge = (type: string) => {
    switch (type) {
      case "photo":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
            <Camera size={11} weight="bold" />
            <span>Photo OCR</span>
          </span>
        );
      case "barcode":
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
            <Barcode size={11} weight="bold" />
            <span>Barcode</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 bg-white/[0.04] px-2 py-0.5 rounded-full border border-white/5">
            <Flask size={11} weight="bold" />
            <span>Text</span>
          </span>
        );
    }
  };

  const cleanPct =
    telemetry.totalScans > 0
      ? Math.round((telemetry.cleanScansCount / telemetry.totalScans) * 100)
      : 0;
  const modPct =
    telemetry.totalScans > 0
      ? Math.round((telemetry.moderateScansCount / telemetry.totalScans) * 100)
      : 0;
  const highPct = telemetry.totalScans > 0 ? Math.max(0, 100 - cleanPct - modPct) : 0;

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="space-y-7">
        {/* 4-Card Macro Telemetry Strip */}
        <section
          aria-label="Exposure summary metrics"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {/* Card 1: Total Scans */}
          <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-5 space-y-2.5 hover:border-[#f4f1ea]/[0.14] transition-colors">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em]">
                Products Decoded
              </span>
              <div className="w-7 h-7 rounded-lg bg-[#161b18] border border-[#f4f1ea]/[0.07] flex items-center justify-center text-[#9ca39b]">
                <ChartLineUp size={15} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-[#f4f1ea] tracking-tight tabular-nums">
                {telemetry.totalScans}
              </span>
              <span className="text-xs text-[#6b736b]">logged labels</span>
            </div>
            <p className="text-xs text-[#9ca39b]">
              {exposures.length} distinct compounds tracked
            </p>
          </div>

          {/* Card 2: Average Purity Score */}
          <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-5 space-y-2.5 hover:border-[#f4f1ea]/[0.14] transition-colors">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em]">
                Average Purity
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-300">
                <Sparkle size={15} weight="fill" />
              </div>
            </div>
            <div className="flex items-baseline gap-1">
              <span
                className={`font-mono text-3xl font-bold tracking-tight tabular-nums ${
                  telemetry.totalScans === 0
                    ? "text-[#6b736b]"
                    : telemetry.averageScore >= 7
                    ? "text-emerald-400"
                    : telemetry.averageScore >= 4
                    ? "text-amber-400"
                    : "text-rose-400"
                }`}
              >
                {telemetry.totalScans > 0 ? telemetry.averageScore.toFixed(1) : "—"}
              </span>
              {telemetry.totalScans > 0 && (
                <span className="font-mono text-xs text-[#6b736b] font-medium">/ 10</span>
              )}
            </div>
            <p className="text-xs text-[#9ca39b]">
              Across all historical label evaluations
            </p>
          </div>

          {/* Card 3: Clean Ratio & Tier Bar */}
          <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-5 space-y-2.5 hover:border-[#f4f1ea]/[0.14] transition-colors">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em]">
                Clean Ratio
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-300">
                <ShieldCheck size={15} weight="fill" />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold text-[#f4f1ea] tracking-tight tabular-nums">
                {telemetry.cleanRatio}%
              </span>
              <span className="font-mono text-xs text-[#6b736b] tabular-nums">
                {telemetry.cleanScansCount}/{telemetry.totalScans} clean
              </span>
            </div>
            {/* Segmented Risk Distribution Bar */}
            <div className="h-1.5 w-full rounded-full bg-[#080a09] overflow-hidden flex gap-0.5 border border-[#f4f1ea]/[0.05]">
              {telemetry.totalScans > 0 && (
                <>
                  {cleanPct > 0 && (
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${cleanPct}%` }}
                      title={`${telemetry.cleanScansCount} clean`}
                    />
                  )}
                  {modPct > 0 && (
                    <div
                      className="h-full bg-amber-500 rounded-full"
                      style={{ width: `${modPct}%` }}
                      title={`${telemetry.moderateScansCount} moderate`}
                    />
                  )}
                  {highPct > 0 && (
                    <div
                      className="h-full bg-rose-500 rounded-full"
                      style={{ width: `${highPct}%` }}
                      title={`${telemetry.highRiskScansCount} high concern`}
                    />
                  )}
                </>
              )}
            </div>
          </div>

          {/* Card 4: Top Priority Additive */}
          <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-5 space-y-2.5 hover:border-[#f4f1ea]/[0.14] transition-colors">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.14em]">
                Top Concern
              </span>
              <div className="w-7 h-7 rounded-lg bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-300">
                <Flame size={15} weight="fill" />
              </div>
            </div>
            <div className="min-w-0">
              <span className="font-serif text-2xl text-[#f4f1ea] tracking-tight truncate block leading-tight">
                {telemetry.topExposure ? telemetry.topExposure.name : "Clean Slate"}
              </span>
              <span className="font-mono text-[11px] text-[#9ca39b] block mt-1 tabular-nums">
                {telemetry.topExposure
                  ? `${telemetry.topExposure.count}x logged · ${telemetry.highRiskExposureCount} high-risk`
                  : "No recurring additives recorded"}
              </span>
            </div>
          </div>
        </section>

        {/* Search & Risk Filter Control Bar */}
        <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <MagnifyingGlass
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b736b]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleScanLimit(10);
              }}
              placeholder="Filter scans or additives by name, ingredient, or category..."
              aria-label="Search scans and exposures"
              className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.08] text-xs sm:text-sm text-[#f4f1ea] placeholder:text-[#6b736b] focus:outline-none focus:border-emerald-500/45 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6b736b] hover:text-[#f4f1ea] cursor-pointer"
              >
                <X size={13} weight="bold" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter by risk tier"
            className="flex items-center gap-1 p-1 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.07] text-xs font-mono overflow-x-auto"
          >
            {(
              [
                { id: "all", label: "All Tiers" },
                { id: "high", label: "High Risk" },
                { id: "moderate", label: "Moderate" },
                { id: "low", label: "Clean" },
              ] as const
            ).map((tab) => {
              const active = riskFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setRiskFilter(tab.id);
                    setVisibleScanLimit(10);
                  }}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors duration-150 cursor-pointer ${
                    active
                      ? tab.id === "high"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : tab.id === "moderate"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        : tab.id === "low"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-white/10 text-white border border-white/10"
                      : "text-zinc-400 hover:text-zinc-200 border border-transparent"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 12-Column Interactive Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (5 Cols): Interactive Chronic Additive Ledger */}
          <section className="lg:col-span-5 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
            <div className="p-5 border-b border-[#f4f1ea]/[0.07] bg-[#161b18] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Flame size={17} className="text-amber-400" weight="fill" aria-hidden="true" />
                <h2 className="font-semibold text-[#f4f1ea] text-sm sm:text-base">
                  Chronic Additive Ledger
                </h2>
              </div>
              <span className="text-xs text-[#6b736b] font-mono tabular-nums">
                {filteredExposures.length} MATCHED
              </span>
            </div>

            <div className="p-4 space-y-2.5">
              {displayedExposures.map((exp) => {
                const tier = getTierStyles(exp.ingredient.riskLevel);
                const isExpanded = expandedExposureId === exp.id;
                const widthPct = Math.max(
                  8,
                  Math.round((exp.exposureCount / maxExposureCount) * 100)
                );

                return (
                  <div
                    key={exp.id}
                    className={`rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07] hover:border-[#f4f1ea]/[0.14] transition-colors overflow-hidden ${tier.leftBorder}`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedExposureId(isExpanded ? null : exp.id)
                      }
                      className="w-full text-left p-3.5 cursor-pointer space-y-2"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-heading font-semibold text-zinc-100 text-sm truncate">
                            {exp.ingredient.name}
                          </h3>
                          <div className="text-[11px] text-zinc-400 capitalize flex items-center gap-2 mt-0.5">
                            <span className={`font-medium ${tier.text}`}>
                              {exp.ingredient.riskLevel} risk
                            </span>
                            <span>•</span>
                            <span className="text-zinc-500 truncate">
                              {exp.ingredient.category || "Compound"}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Badge
                            variant="secondary"
                            className="bg-[#1a1d22] text-zinc-200 border border-white/10 px-2.5 py-0.5 text-xs font-heading font-semibold rounded-full"
                          >
                            {exp.exposureCount}x
                          </Badge>
                          <CaretDown
                            size={13}
                            className={`text-zinc-500 transition-transform duration-150 ${
                              isExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </div>
                      </div>

                      {/* Relative Frequency Progress Bar */}
                      <div className="h-1 w-full rounded-full bg-white/[0.04] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${tier.bar} opacity-70`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-white/[0.06] bg-[#101216] p-3.5 space-y-3 text-xs">
                        {exp.ingredient.origin && (
                          <div className="text-zinc-400">
                            <span className="text-zinc-500 font-medium">Origin: </span>
                            <span className="text-zinc-200 capitalize">
                              {exp.ingredient.origin}
                            </span>
                          </div>
                        )}

                        {(exp.ingredient.cons.length > 0 ||
                          exp.ingredient.longTermNeg.length > 0) && (
                          <div className="p-2.5 rounded-xl bg-rose-500/[0.05] border border-rose-500/15 space-y-1">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-400 block">
                              Watchouts
                            </span>
                            <p className="text-zinc-300 leading-relaxed">
                              {[...exp.ingredient.cons, ...exp.ingredient.longTermNeg]
                                .slice(0, 3)
                                .join(" · ")}
                            </p>
                          </div>
                        )}

                        {exp.ingredient.counterNeeded &&
                          (exp.ingredient.counterNutrients.length > 0 ||
                            exp.ingredient.counterSuggestions.length > 0) && (
                            <div className="p-2.5 rounded-xl bg-emerald-500/[0.05] border border-emerald-500/15 space-y-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 block">
                                Mitigating Nutrition
                              </span>
                              <p className="text-zinc-300 leading-relaxed">
                                {[
                                  ...exp.ingredient.counterNutrients,
                                  ...exp.ingredient.counterSuggestions,
                                ]
                                  .slice(0, 4)
                                  .join(", ")}
                              </p>
                            </div>
                          )}

                        <div className="pt-0.5 flex items-center justify-between">
                          <span className="text-[11px] text-zinc-500">
                            Last seen {formatRelativeDate(exp.lastSeenAt)}
                          </span>
                          <Link
                            href="/guru"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                          >
                            <Sparkle size={12} weight="fill" />
                            <span>Ask Health Guru</span>
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredExposures.length === 0 && (
                <div className="flex flex-col items-center justify-center p-10 text-center text-zinc-500 space-y-2">
                  <div className="w-11 h-11 rounded-2xl bg-[#1a1d22] border border-white/5 flex items-center justify-center">
                    <CheckCircle size={20} className="text-emerald-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-300">
                    {exposures.length === 0 ? "No Exposures Logged" : "No Matching Compounds"}
                  </h3>
                  <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
                    {exposures.length === 0
                      ? "Scan packaged foods or medicines to start tracking your recurring additive profile."
                      : "Try adjusting your search or risk tier filter."}
                  </p>
                </div>
              )}

              {filteredExposures.length > 10 && (
                <button
                  type="button"
                  onClick={() => setShowAllExposures((prev) => !prev)}
                  className="w-full py-2.5 rounded-xl border border-white/[0.07] bg-[#0b0c0e]/60 hover:bg-[#1a1d22] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  {showAllExposures
                    ? "Show Top 10"
                    : `Show All ${filteredExposures.length} Compounds`}
                </button>
              )}
            </div>
          </section>

          {/* Right Column (7 Cols): Scanned Products Archive */}
          <section className="lg:col-span-7 rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
            <div className="p-5 border-b border-[#f4f1ea]/[0.07] bg-[#161b18] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarBlank size={17} className="text-emerald-400" aria-hidden="true" />
                <h2 className="font-semibold text-[#f4f1ea] text-sm sm:text-base">
                  Scanned Products Archive
                </h2>
              </div>
              <span className="text-xs text-[#6b736b] font-mono tabular-nums">
                {filteredScans.length} LOGGED
              </span>
            </div>

            <div className="p-4 space-y-3">
              {displayedScans.map((scan) => {
                const scanTier = getScoreRiskTier(scan.overallScore);
                const styles = getTierStyles(scanTier);

                return (
                  <div
                    key={scan.id}
                    className="p-4 rounded-xl bg-[#080a09] border border-[#f4f1ea]/[0.07] hover:border-[#f4f1ea]/[0.15] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      {/* Score Pill Badge */}
                      <div
                        className={`w-12 h-12 rounded-xl border ${styles.bg} ${styles.border} flex flex-col items-center justify-center shrink-0 tabular-nums`}
                      >
                        <span className={`font-mono text-sm font-bold ${styles.text}`}>
                          {scan.overallScore.toFixed(1)}
                        </span>
                        <span className="font-mono text-[9px] text-[#6b736b] uppercase">/10</span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {renderModalityBadge(scan.inputType)}
                          <span className="text-[11px] text-zinc-500 flex items-center gap-1 font-medium">
                            <Clock size={11} />
                            <span>{formatRelativeDate(scan.createdAt)}</span>
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            · {scan.ingredients.length} compounds
                          </span>
                        </div>

                        <h3 className="font-heading font-semibold text-zinc-100 text-sm sm:text-base truncate leading-tight">
                          {scan.productName || scan.rawInput.substring(0, 48) + "..."}
                        </h3>

                        <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                          {scan.summary}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenReport(scan)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-zinc-200 hover:text-white transition-colors border border-white/[0.08] cursor-pointer shrink-0"
                    >
                      <span>Inspect Report</span>
                      <ArrowRight size={12} className="text-emerald-400" />
                    </button>
                  </div>
                );
              })}

              {filteredScans.length === 0 && (
                <div className="flex flex-col items-center justify-center p-12 text-center text-zinc-500 space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#1a1d22] border border-white/5 flex items-center justify-center text-zinc-400">
                    <Flask size={22} className="text-emerald-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-300">
                    {scans.length === 0 ? "No Past Scans Found" : "No Scans Match Filters"}
                  </h3>
                  <p className="text-xs text-zinc-500 max-w-xs leading-relaxed">
                    {scans.length === 0
                      ? "Decode a product on the Home scanner and your full safety report will appear here."
                      : "Clear your search or switch risk tier filter to view older evaluations."}
                  </p>
                </div>
              )}

              {filteredScans.length > visibleScanLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleScanLimit((prev) => prev + 10)}
                  className="w-full py-2.5 rounded-xl border border-white/[0.07] bg-[#0b0c0e]/60 hover:bg-[#1a1d22] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  Load More Scans ({filteredScans.length - visibleScanLimit} remaining)
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Historical Report Inspection Modal */}
        {mounted &&
          typeof window !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {selectedReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-hidden">
                  {/* Backdrop Blur */}
                  <m.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    onClick={() => setSelectedReport(null)}
                    className="absolute inset-0 bg-[#0b0c0e]/85 backdrop-blur-xl"
                  />

                  {/* Dialog Body */}
                  <m.div
                    initial={{ opacity: 0, scale: 0.97, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 8 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    role="dialog"
                    aria-modal="true"
                    aria-label={selectedProductName}
                    className="relative w-full max-w-4xl bg-[#101311] border border-[#f4f1ea]/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh] z-10"
                  >
                    {/* Dialog Top Bar */}
                    <div className="flex items-center justify-between px-5 sm:px-7 py-4 border-b border-[#f4f1ea]/[0.08] bg-[#161b18]">
                      <div className="flex items-center gap-2.5 min-w-0 pr-4">
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                          <Image
                            src="/icon.png"
                            alt="Decode Logo"
                            width={28}
                            height={28}
                            className="object-cover"
                          />
                        </div>
                        <h3 className="font-serif text-xl text-[#f4f1ea] truncate">
                          {selectedProductName}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedReport(null)}
                        aria-label="Close dialog"
                        className="w-9 h-9 rounded-full bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
                      >
                        <X size={17} />
                      </button>
                    </div>

                    {/* Scrollable Report Viewport */}
                    <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6">
                      {/* Recorded Allergen Conflict Banner */}
                      {selectedReport.allergenAlert?.hasConflict && (
                        <div
                          role="alert"
                          className="rounded-2xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-rose-200"
                        >
                          <WarningOctagon
                            size={18}
                            weight="fill"
                            className="text-rose-400 shrink-0 mt-0.5"
                          />
                          <div>
                            <span className="font-bold uppercase tracking-wider text-rose-300 mr-2">
                              Allergen Conflict Recorded:
                            </span>
                            <span>
                              {selectedReport.allergenAlert.conflictingAllergens.join(", ")}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Score & Summary Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                        {/* Safety Score Radial Dial */}
                        <div className="md:col-span-4 rounded-3xl border border-white/[0.07] bg-[#0b0c0e]/60 flex flex-col items-center justify-center">
                          <ModalSafetyDial score={selectedReport.overallScore} />
                        </div>

                        {/* Summary & Tally Card */}
                        <div className="md:col-span-8 rounded-3xl border border-white/[0.07] bg-[#0b0c0e]/60 p-5 sm:p-6 flex flex-col justify-between space-y-4">
                          <div className="space-y-2">
                            <h4 className="text-xs font-semibold text-zinc-400 uppercase tracking-widest flex items-center gap-2">
                              <ChartLineUp size={14} className="text-emerald-400" />
                              <span>Biochemical Summary</span>
                            </h4>
                            <p className="text-zinc-200 text-sm leading-relaxed">
                              {selectedReport.summary}
                            </p>
                          </div>

                          {/* Concern Count Breakdown */}
                          <div className="grid grid-cols-3 gap-2.5 border-t border-white/[0.07] pt-3 text-center">
                            <div className="p-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/20">
                              <span className="block text-xl font-heading font-bold text-rose-400">
                                {selectedReport.scoreBreakdown?.highConcernCount ?? 0}
                              </span>
                              <span className="text-[10px] text-zinc-400 uppercase tracking-wide">
                                High Risk
                              </span>
                            </div>

                            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20">
                              <span className="block text-xl font-heading font-bold text-amber-400">
                                {selectedReport.scoreBreakdown?.moderateConcernCount ?? 0}
                              </span>
                              <span className="text-[10px] text-zinc-400 uppercase tracking-wide">
                                Moderate
                              </span>
                            </div>

                            <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
                              <span className="block text-xl font-heading font-bold text-emerald-400">
                                {selectedReport.scoreBreakdown?.lowConcernCount ?? 0}
                              </span>
                              <span className="text-[10px] text-zinc-400 uppercase tracking-wide">
                                Clean
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Detailed Ingredient Accordion */}
                      <div className="rounded-3xl border border-white/[0.07] bg-[#0b0c0e]/60 overflow-hidden">
                        <div className="p-4 sm:p-5 border-b border-white/[0.07] bg-[#16181d]/50 flex items-center justify-between">
                          <h4 className="font-heading font-semibold text-zinc-100 text-sm flex items-center gap-2">
                            <ShieldCheck size={16} className="text-emerald-400" />
                            <span>Detailed Ingredient Profiles</span>
                          </h4>
                          <span className="text-xs text-zinc-500 font-mono">
                            {loadingReport
                              ? "Loading details…"
                              : `${selectedReport.ingredients?.length ?? 0} ITEMS`}
                          </span>
                        </div>

                        <div className="p-4 space-y-2.5">
                          {selectedReport.ingredients?.map((ing, i) => {
                            const isExpanded = expandedIdx === i;
                            const riskStyles = getTierStyles(
                              ing.allergenConflict ? "high" : ing.riskLevel || "low"
                            );
                            return (
                              <div
                                key={i}
                                className={`rounded-2xl bg-[#131518]/70 border border-white/[0.06] transition-colors overflow-hidden ${riskStyles.leftBorder}`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setExpandedIdx(isExpanded ? null : i)}
                                  className="w-full text-left p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
                                >
                                  <div className="min-w-0 flex-1">
                                    <h5 className="font-heading font-semibold text-zinc-100 text-sm truncate">
                                      {ing.name}
                                    </h5>
                                    <div className="text-xs text-zinc-400 capitalize mt-0.5 flex flex-wrap items-center gap-2">
                                      <span className="text-zinc-300">{ing.normalisedName}</span>
                                      <span>•</span>
                                      <span className="text-zinc-500">
                                        {ing.category || "General"}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <Badge
                                      className={`${riskStyles.bg} ${riskStyles.text} ${riskStyles.border} border text-[10px] tracking-wider uppercase font-semibold px-2 py-0.5 rounded-full`}
                                    >
                                      {ing.allergenConflict ? "Allergen" : ing.riskLevel}
                                    </Badge>
                                    <CaretDown
                                      size={14}
                                      className={`text-zinc-400 transition-transform duration-150 ${
                                        isExpanded ? "rotate-180" : ""
                                      }`}
                                    />
                                  </div>
                                </button>

                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <m.div
                                      initial={{ opacity: 0, y: -4 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.15, ease: "easeOut" }}
                                      className="border-t border-white/[0.06] bg-[#0e1014]/80 p-4 sm:p-5 space-y-3.5 text-xs sm:text-sm"
                                    >
                                      {/* Pros & Cons */}
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                        {ing.pros && ing.pros.length > 0 && (
                                          <div className="space-y-1 p-3 rounded-2xl bg-emerald-500/[0.04] border border-emerald-500/15">
                                            <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                                              <CheckCircle size={12} weight="bold" />
                                              <span>Pros / Purpose</span>
                                            </span>
                                            <ul className="list-disc list-inside text-zinc-300 space-y-0.5 pl-1 text-xs">
                                              {ing.pros.map((pro, idx) => (
                                                <li key={idx}>{pro}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        )}

                                        {ing.cons && ing.cons.length > 0 && (
                                          <div className="space-y-1 p-3 rounded-2xl bg-rose-500/[0.04] border border-rose-500/15">
                                            <span className="text-[10px] font-semibold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                                              <Warning size={12} weight="bold" />
                                              <span>Cons / Concerns</span>
                                            </span>
                                            <ul className="list-disc list-inside text-zinc-300 space-y-0.5 pl-1 text-xs">
                                              {ing.cons.map((con, idx) => (
                                                <li key={idx}>{con}</li>
                                              ))}
                                            </ul>
                                          </div>
                                        )}
                                      </div>

                                      {/* Active Counters */}
                                      {ing.counter?.needed &&
                                        (ing.counter.nutrients?.length ||
                                          ing.counter.suggestions?.length) && (
                                          <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/15 space-y-1.5">
                                            <span className="text-[10px] font-semibold text-emerald-300 uppercase tracking-wider flex items-center gap-1">
                                              <Info size={13} weight="bold" />
                                              <span>Mitigating Nutrition</span>
                                            </span>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                              {ing.counter.nutrients &&
                                                ing.counter.nutrients.length > 0 && (
                                                  <div>
                                                    <span className="text-zinc-500 block">
                                                      Nutrients:
                                                    </span>
                                                    <span className="text-zinc-200 font-medium">
                                                      {ing.counter.nutrients.join(", ")}
                                                    </span>
                                                  </div>
                                                )}
                                              {ing.counter.suggestions &&
                                                ing.counter.suggestions.length > 0 && (
                                                  <div>
                                                    <span className="text-zinc-500 block">
                                                      Dietary Switches:
                                                    </span>
                                                    <span className="text-zinc-200 font-medium">
                                                      {ing.counter.suggestions.join(", ")}
                                                    </span>
                                                  </div>
                                                )}
                                            </div>
                                          </div>
                                        )}

                                      {/* Did You Know */}
                                      {ing.didYouKnow && (
                                        <div className="text-xs text-[#9ca39b] bg-emerald-500/[0.06] border border-emerald-500/25 p-3 rounded-xl leading-relaxed flex items-start gap-2">
                                          <Info size={14} className="text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                                          <span className="italic">{ing.didYouKnow}</span>
                                        </div>
                                      )}
                                    </m.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </m.div>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
