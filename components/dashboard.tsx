"use client";

import { useState, useEffect, useRef, useMemo, ChangeEvent, DragEvent } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import {
  LazyMotion,
  domAnimation,
  m,
  AnimatePresence,
  MotionConfig,
} from "motion/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import Navbar from "@/components/navbar";
import { BentoScanHeader } from "@/components/bento-scan-header";
import {
  STARTER_SAMPLES,
  useScan,
  type ScanIngredient,
} from "@/components/scan-provider";
import type { GuruProductContext } from "@/components/guru-chat-drawer";

const GuruChatDrawer = dynamic(
  () => import("@/components/guru-chat-drawer").then((mod) => mod.GuruChatDrawer),
  { ssr: false }
);
import {
  Scan,
  Warning,
  ShieldCheck,
  ChartLineUp,
  CaretDown,
  Flask,
  Camera,
  Barcode,
  UploadSimple,
  X,
  MagnifyingGlass,
  Info,
  Sparkle,
  ChatCircleDots,
  SlidersHorizontal,
  BookOpenText,
  ArrowSquareOut,
  ArrowRight,
} from "@phosphor-icons/react";

export interface IngredientCitation {
  regulatoryBody: string;
  summary: string;
  citationUrl: string;
}

export function isSafeHttpUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function IngredientCitationCard({ citation }: { citation: IngredientCitation }) {
  const safeHref = isSafeHttpUrl(citation.citationUrl) ? citation.citationUrl.trim() : null;

  return (
    <div className="p-3 rounded-lg bg-sky-950/20 border border-sky-500/20 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
          <BookOpenText size={13} aria-hidden="true" />
          <span>Regulatory Monograph</span>
        </span>
        <Badge className="bg-sky-500/15 text-sky-300 border border-sky-500/30 text-[10px] tracking-wider uppercase font-semibold">
          {citation.regulatoryBody}
        </Badge>
      </div>
      <p className="text-xs text-zinc-300 leading-relaxed">{citation.summary}</p>
      {safeHref && (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky-400 hover:text-sky-300 underline underline-offset-2 transition-colors"
        >
          <span>View official monograph</span>
          <ArrowSquareOut size={13} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

export interface DashboardUserProfile {
  allergens: string[];
  dietaryRegimes: string[];
  healthConditions: string[];
}

interface ProfileApiResponse {
  profile: {
    id: string;
    allergens: string[];
    dietaryRegimes: string[];
    healthConditions: string[];
  } | null;
}

interface DashboardProps {
  initialProfile?: DashboardUserProfile;
}

export default function Dashboard({ initialProfile }: DashboardProps) {
  const {
    mode,
    setMode,
    input,
    setInput,
    productName,
    setProductName,
    loading,
    result,
    error,
    setError,
    expandedIdx,
    setExpandedIdx,
    filterCategory,
    setFilterCategory,
    photoPreview,
    photoBase64,
    setPhotoData,
    barcodeQuery,
    setBarcodeQuery,
    barcodeLoading,
    barcodeProduct,
    hasUnseenResult,
    markResultSeen,
    lookupBarcode: handleBarcodeLookup,
    startScan: handleScan,
    loadStarterSample: seedStarterSample,
    resetScanResult,
  } = useScan();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // User Safety Profile State (hydrated from SSR cache when available)
  const [userProfile, setUserProfile] = useState<DashboardUserProfile>(
    initialProfile ?? { allergens: [], dietaryRegimes: [], healthConditions: [] }
  );

  // Health Guru Drawer State
  const [isGuruOpen, setIsGuruOpen] = useState(false);
  const [hasOpenedGuru, setHasOpenedGuru] = useState(false);
  const [guruContext, setGuruContext] = useState<GuruProductContext | null>(null);
  const [guruInitialPrompt, setGuruInitialPrompt] = useState("");
  const resizeRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resizeRafRef.current !== null) {
        cancelAnimationFrame(resizeRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (hasUnseenResult) {
      markResultSeen();
    }
  }, [hasUnseenResult, markResultSeen]);

  const handleOpenGuruGeneral = () => {
    setHasOpenedGuru(true);
    setGuruContext(null);
    setGuruInitialPrompt("");
    setIsGuruOpen(true);
  };

  const handleAskGuruAboutProduct = () => {
    if (!result) {
      handleOpenGuruGeneral();
      return;
    }

    const resolvedName =
      productName.trim() || barcodeProduct?.productName || "this scanned product";

    setHasOpenedGuru(true);
    setGuruContext({
      productName: resolvedName,
      purityScore: result.overallScore,
      summary: result.summary,
      ingredients: result.ingredients.map((ing) => ({
        name: ing.name,
        normalisedName: ing.normalisedName,
        riskLevel: ing.riskLevel,
        allergenConflict: ing.allergenConflict,
      })),
      allergenAlert: result.allergenAlert,
    });
    setGuruInitialPrompt(
      `Analyze ${resolvedName} against my health profile. Are there any high-risk additives, allergen risks, or cleaner swaps I should consider?`
    );
    setIsGuruOpen(true);
  };

  useEffect(() => {
    if (initialProfile) {
      return;
    }

    const controller = new AbortController();

    async function loadProfile() {
      try {
        const res = await fetch("/api/profile", { signal: controller.signal });
        if (!res.ok) return;
        const data = (await res.json()) as ProfileApiResponse;
        if (!data.profile) return;

        setUserProfile({
          allergens: data.profile.allergens ?? [],
          dietaryRegimes: data.profile.dietaryRegimes ?? [],
          healthConditions: data.profile.healthConditions ?? [],
        });
      } catch {
        // Non-fatal: gracefully keep default profile state when unauthenticated or offline
      }
    }

    loadProfile();
    return () => controller.abort();
  }, [initialProfile]);

  const scheduleTextareaResize = () => {
    if (resizeRafRef.current !== null) {
      cancelAnimationFrame(resizeRafRef.current);
    }
    resizeRafRef.current = requestAnimationFrame(() => {
      resizeRafRef.current = null;
      const el = textareaRef.current;
      if (!el) return;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    });
  };

  const handleInputChange = (val: string) => {
    setInput(val);
    scheduleTextareaResize();
  };

  // Client-side image compression using zero-copy ObjectURL + canvas
  const processImageFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (JPEG, PNG, WebP).");
      return;
    }
    setError("");

    const objectUrl = URL.createObjectURL(file);
    const img = document.createElement("img");
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const maxDim = 1024;
        let { width, height } = img;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.8);
          setPhotoData(compressedDataUrl, compressedDataUrl);
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setError("Unable to decode image file. Please try another photo.");
    };
    img.src = objectUrl;
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const loadStarterSample = (sample: (typeof STARTER_SAMPLES)[number]) => {
    seedStarterSample(sample);
    scheduleTextareaResize();
  };

  const filteredIngredients = useMemo(() => {
    if (!result?.ingredients) return [];
    if (filterCategory === "all") return result.ingredients;
    return result.ingredients.filter((ing) => ing.riskLevel === filterCategory);
  }, [result, filterCategory]);

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "low":
        return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "moderate":
        return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "high":
        return "bg-red-500/10 text-red-400 border-red-500/20";
      default:
        return "bg-zinc-500/10 text-zinc-400 border-zinc-500/20";
    }
  };

  const getRiskBorder = (risk: string) => {
    switch (risk) {
      case "low":
        return "border-l-4 border-l-emerald-500/70";
      case "moderate":
        return "border-l-4 border-l-amber-500/70";
      case "high":
        return "border-l-4 border-l-red-500/70";
      default:
        return "border-l-4 border-l-zinc-500/70";
    }
  };

  const totalAllergensCount = userProfile.allergens.length;
  const totalConditionsCount = userProfile.healthConditions.length;

  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <div className="min-h-[100dvh] bg-[#080a09] bg-assay-grid text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
        <Navbar />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-7">
          {/* Compact Clinical Monograph Header */}
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.08] pb-6">
            <div className="space-y-2">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-400 block">
                Specimen Decoder // Food &amp; Pharma
              </span>
              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-[#f4f1ea] leading-[1.02]">
                Know what you <span className="italic text-emerald-400">consume.</span>
              </h1>
              <p className="text-[#9ca39b] text-sm sm:text-base max-w-xl leading-relaxed">
                Analyze packaged labels via text, camera photo, or barcode to expose synthetic additives, allergen conflicts, and regulatory toxicology context.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenGuruGeneral}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 px-4 h-10 text-xs font-semibold text-emerald-300 transition-colors duration-150 cursor-pointer"
              >
                <Sparkle size={14} weight="fill" aria-hidden="true" />
                <span>Ask Health Guru</span>
              </button>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#f4f1ea]/[0.09] bg-[#101311] hover:bg-[#161b18] px-4 h-10 text-xs font-medium text-[#f4f1ea] transition-colors duration-150"
              >
                <SlidersHorizontal size={14} className="text-[#9ca39b]" aria-hidden="true" />
                <span>
                  Profile ({totalAllergensCount} {totalAllergensCount === 1 ? "allergen" : "allergens"})
                </span>
              </Link>
            </div>
          </header>

          {/* Main Workspace Grid: 2-Column Assay Chamber before scan, Full-Width on results */}
          <div className={result ? "space-y-8" : "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"}>
            {/* Input Chamber */}
            <div className={result ? "w-full space-y-5" : "lg:col-span-7 space-y-5"}>
              <div className="rounded-2xl border border-[#f4f1ea]/[0.09] bg-[#101311] focus-within:border-emerald-500/40 focus-within:shadow-[0_0_24px_-6px_rgba(52,211,153,0.16)] transition-[border-color,box-shadow] duration-200 overflow-hidden shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
                {/* Top Bar with Mode Switcher */}
                <div className="p-4 sm:p-5 border-b border-[#f4f1ea]/[0.07] bg-[#161b18] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Flask size={16} className="text-emerald-400" weight="duotone" aria-hidden="true" />
                      <h2 className="font-semibold text-[#f4f1ea] text-sm">Analyze Product Label</h2>
                    </div>
                    <p className="text-xs text-[#9ca39b] mt-0.5">
                      {mode === "text" && "Type or paste comma-separated ingredients"}
                      {mode === "photo" && "Upload or snap a photo of the nutrition/ingredient label"}
                      {mode === "barcode" && "Lookup product barcode via OpenFoodFacts"}
                    </p>
                  </div>

                  {/* Scan Mode Toggle Tabs */}
                  <div
                    role="tablist"
                    aria-label="Scan input mode"
                    className="flex items-center gap-1 p-1 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.08]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "text"}
                      onClick={() => setMode("text")}
                      className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        mode === "text"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                          : "text-[#9ca39b] hover:text-[#f4f1ea] border border-transparent"
                      }`}
                    >
                      <Flask size={14} aria-hidden="true" />
                      <span>Text</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "photo"}
                      onClick={() => setMode("photo")}
                      className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        mode === "photo"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                          : "text-[#9ca39b] hover:text-[#f4f1ea] border border-transparent"
                      }`}
                    >
                      <Camera size={14} aria-hidden="true" />
                      <span>Photo</span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "barcode"}
                      onClick={() => setMode("barcode")}
                      className={`flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer ${
                        mode === "barcode"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                          : "text-[#9ca39b] hover:text-[#f4f1ea] border border-transparent"
                      }`}
                    >
                      <Barcode size={14} aria-hidden="true" />
                      <span>Barcode</span>
                    </button>
                  </div>
                </div>

                {/* Mode-Specific Input Areas */}
                <div className="p-4 sm:p-6 space-y-4">
                  {/* 1. TEXT MODE */}
                  {mode === "text" && (
                    <div className="space-y-3">
                      <input
                        type="text"
                        aria-label="Optional product name"
                        placeholder="Optional Product Name (e.g. Diet Coke, Amul Butter)"
                        value={productName}
                        onChange={(e) => setProductName(e.target.value)}
                        className="w-full h-11 px-4 bg-[#080a09] border border-[#f4f1ea]/[0.09] rounded-xl text-xs sm:text-sm text-[#f4f1ea] placeholder:text-[#6b736b] focus:outline-none focus:border-emerald-500/45 transition-colors"
                      />

                      <Textarea
                        ref={textareaRef}
                        aria-label="Product ingredients list"
                        placeholder="e.g. Carbonated Water, Sugar, High Fructose Corn Syrup, Caramel Color (E150d), Phosphoric Acid, Natural Flavors, Caffeine, Sodium Benzoate..."
                        className="min-h-[155px] max-h-[480px] bg-[#080a09] border-[#f4f1ea]/[0.09] text-[#f4f1ea] placeholder:text-[#6b736b] focus-visible:ring-emerald-500/25 focus-visible:border-emerald-500/45 rounded-xl resize-none leading-relaxed text-sm p-4 overflow-hidden"
                        value={input}
                        onChange={(e) => handleInputChange(e.target.value)}
                      />
                    </div>
                  )}

                {/* 2. PHOTO / CAMERA MODE */}
                {mode === "photo" && (
                  <div className="space-y-4">
                    <input
                      type="text"
                      placeholder="Optional Product Name (e.g. Haldiram's Bhujia)"
                      value={productName}
                      onChange={(e) => setProductName(e.target.value)}
                      className="w-full h-10 px-4 bg-zinc-950/60 border border-zinc-800/80 rounded-xl text-xs sm:text-sm text-zinc-300 placeholder:text-zinc-700 focus:outline-none focus:border-emerald-500/30 focus:ring-1 focus:ring-emerald-500/20"
                    />

                    {/* Hidden Native File & Camera Inputs */}
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <input
                      type="file"
                      ref={cameraInputRef}
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileChange}
                      className="hidden"
                    />

                    {!photoPreview ? (
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all cursor-pointer ${
                          isDragging
                            ? "border-emerald-500 bg-emerald-500/5"
                            : "border-zinc-800 hover:border-zinc-700 bg-zinc-950/40"
                        }`}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <div className="flex flex-col items-center justify-center space-y-4">
                          <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400 group-hover:scale-105 transition-transform">
                            <UploadSimple size={24} className="text-emerald-400" />
                          </div>

                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-zinc-200">
                              Drop label photo here or{" "}
                              <span className="text-emerald-400 underline">browse files</span>
                            </p>
                            <p className="text-xs text-zinc-500">
                              Supports JPG, PNG, WebP up to 10MB • Clear back packaging works best
                            </p>
                          </div>

                          <div className="flex items-center gap-3 pt-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                cameraInputRef.current?.click();
                              }}
                              className="rounded-full bg-zinc-900 border-white/10 hover:bg-zinc-800 text-zinc-200 text-xs gap-1.5"
                            >
                              <Camera size={14} className="text-emerald-400" />
                              <span>Take Photo</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="relative rounded-2xl border border-white/10 bg-zinc-950/80 p-4 flex flex-col sm:flex-row items-center gap-4">
                        <div className="relative w-full sm:w-48 h-44 rounded-xl overflow-hidden bg-zinc-900 border border-white/5 shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={photoPreview}
                            alt="Scanned Label Preview"
                            className="w-full h-full object-cover"
                          />
                        </div>

                        <div className="flex-1 space-y-2 text-center sm:text-left">
                          <div className="flex items-center justify-center sm:justify-start gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                              Label Image Ready
                            </span>
                          </div>
                          <p className="text-sm font-medium text-zinc-200">
                            AI vision will extract and analyze visible ingredients, additives, and warnings.
                          </p>
                          <div className="flex items-center justify-center sm:justify-start gap-2 pt-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => fileInputRef.current?.click()}
                              className="rounded-full bg-zinc-900 border-white/10 hover:bg-zinc-800 text-zinc-300 text-xs"
                            >
                              Change Image
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setPhotoData(null, null)}
                              className="rounded-full text-red-400 hover:bg-red-500/10 text-xs gap-1"
                            >
                              <X size={14} />
                              Remove
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. BARCODE MODE */}
                {mode === "barcode" && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Barcode
                          size={18}
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500"
                        />
                        <input
                          type="text"
                          placeholder="Enter 8 to 14 digit barcode (e.g. 8901030383849)"
                          value={barcodeQuery}
                          onChange={(e) => setBarcodeQuery(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleBarcodeLookup()}
                          className="w-full h-11 pl-10 pr-4 bg-zinc-950/60 border border-zinc-800/80 rounded-xl text-xs sm:text-sm text-zinc-300 placeholder:text-zinc-700 focus:outline-none focus:border-emerald-500/30 focus:ring-1 focus:ring-emerald-500/20"
                        />
                      </div>
                      <Button
                        type="button"
                        onClick={() => handleBarcodeLookup()}
                        disabled={barcodeLoading || !barcodeQuery.trim()}
                        className="bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white rounded-xl h-11 px-5 text-xs font-semibold gap-1.5"
                      >
                        {barcodeLoading ? (
                          <span className="w-4 h-4 border-2 border-zinc-400 border-t-white rounded-full animate-spin" />
                        ) : (
                          <MagnifyingGlass size={15} />
                        )}
                        <span>Lookup</span>
                      </Button>
                    </div>

                    {/* Barcode Result Feedback */}
                    {barcodeProduct && (
                      <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-4 space-y-3">
                        {barcodeProduct.found ? (
                          <div className="flex items-start gap-4">
                            {barcodeProduct.imageUrl && (
                              <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-zinc-900 border border-white/5 shrink-0">
                                <Image
                                  src={barcodeProduct.imageUrl}
                                  alt={barcodeProduct.productName || "Product"}
                                  width={64}
                                  height={64}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            )}
                            <div className="flex-1 space-y-1">
                              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-widest">
                                OpenFoodFacts Match Found
                              </span>
                              <h4 className="text-sm font-semibold text-white">
                                {barcodeProduct.productName}
                              </h4>
                              {barcodeProduct.brands && (
                                <p className="text-xs text-zinc-500">{barcodeProduct.brands}</p>
                              )}
                              {barcodeProduct.hasIngredients ? (
                                <p className="text-xs text-zinc-400 line-clamp-2 pt-1">
                                  {barcodeProduct.ingredientsText}
                                </p>
                              ) : (
                                <p className="text-xs text-amber-400 pt-1">
                                  ⚠️ Product found, but ingredients text was unlisted in catalog. Please snap a photo instead.
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-amber-400">
                                Barcode #{barcodeProduct.barcode} not found in open database
                              </p>
                              <p className="text-xs text-zinc-500">
                                Common for regional Indian products. Snap a label photo to decode instantly with Gemini.
                              </p>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                setMode("photo");
                                cameraInputRef.current?.click();
                              }}
                              className="rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs gap-1.5 shrink-0"
                            >
                              <Camera size={14} />
                              <span>Switch to Photo Scan</span>
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Primary Scan Button */}
                <Button
                  onClick={handleScan}
                  disabled={
                    loading ||
                    (mode === "text" && !input.trim()) ||
                    (mode === "photo" && !photoBase64 && !input.trim()) ||
                    (mode === "barcode" && !input.trim() && !photoBase64)
                  }
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl h-12 font-semibold transition-all active:scale-[0.98] shadow-[0_0_20px_-5px_rgba(16,185,129,0.3)] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>
                        {mode === "photo" ? "Reading Image & Decoding..." : "Decoding Ingredients..."}
                      </span>
                    </>
                  ) : (
                    <>
                      <Scan size={16} weight="bold" />
                      <span>
                        {mode === "photo"
                          ? "Decode Photo Label"
                          : mode === "barcode"
                          ? "Decode Scanned Product"
                          : "Decode Ingredients"}
                      </span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <m.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  <Alert className="bg-rose-500/10 border-rose-500/25 text-rose-300 rounded-2xl">
                    <Warning size={16} />
                    <AlertTitle className="font-semibold text-sm">Scan Failed</AlertTitle>
                    <AlertDescription className="text-xs mt-1">{error}</AlertDescription>
                  </Alert>
                </m.div>
              )}
            </AnimatePresence>
          </div>

          {/* Results Panel OR Above-the-Fold Utility Rail */}
          <div className={result ? "w-full" : "lg:col-span-5 space-y-5"}>
            <AnimatePresence mode="wait">
              {result ? (
                <m.div
                  key="results"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  {/* Allergen Safety Precedence & Biochemical Purity Header */}
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={resetScanResult}
                      className="text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      Clear Result
                    </button>
                  </div>

                  <BentoScanHeader
                    purityScore={result.overallScore}
                    productName={productName.trim() || barcodeProduct?.productName || undefined}
                    allergenAlert={result.allergenAlert}
                  />

                  {/* Analysis Summary Card */}
                  <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <h4 className="font-mono text-[10px] font-semibold text-[#9ca39b] uppercase tracking-[0.16em] flex items-center gap-1.5">
                        <ChartLineUp size={14} className="text-emerald-400" aria-hidden="true" />
                        <span>Assay Summary</span>
                      </h4>
                      <p className="text-[#f4f1ea]/90 text-sm leading-relaxed">{result.summary}</p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#f4f1ea]/[0.07] pt-3.5">
                      <div className="flex flex-wrap gap-4 font-mono text-xs tabular-nums">
                        <span className="flex items-center gap-1.5 font-medium text-[#9ca39b]">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/85 border border-rose-400/30" />
                          {result.scoreBreakdown?.highConcernCount ?? 0} High
                        </span>
                        <span className="flex items-center gap-1.5 font-medium text-[#9ca39b]">
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/85 border border-amber-400/30" />
                          {result.scoreBreakdown?.moderateConcernCount ?? 0} Moderate
                        </span>
                        <span className="flex items-center gap-1.5 font-medium text-[#9ca39b]">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/85 border border-emerald-400/30" />
                          {result.scoreBreakdown?.lowConcernCount ?? 0} Clean
                        </span>
                      </div>

                      <Button
                        type="button"
                        onClick={handleAskGuruAboutProduct}
                        className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080a09] text-xs font-semibold px-4 h-10 gap-2 cursor-pointer"
                      >
                        <Sparkle size={15} weight="fill" aria-hidden="true" />
                        <span>Ask Health Guru About This Product</span>
                      </Button>
                    </div>
                  </div>

                  {/* Detailed Breakdown Card */}
                  <div className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] overflow-hidden">
                    <div className="p-5 sm:p-6 border-b border-[#f4f1ea]/[0.07] bg-[#161b18] flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <ShieldCheck size={16} className="text-emerald-400" aria-hidden="true" />
                        <h3 className="font-semibold text-[#f4f1ea] text-sm">
                          Detailed Ingredient Monograph
                        </h3>
                        <span className="text-xs text-[#6b736b] font-mono tabular-nums">
                          ({result.ingredients?.length ?? 0})
                        </span>
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-[#080a09] rounded-xl border border-[#f4f1ea]/[0.08] text-xs font-mono">
                        <button
                          type="button"
                          onClick={() => setFilterCategory("all")}
                          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            filterCategory === "all"
                              ? "bg-[#161b18] text-[#f4f1ea] border border-[#f4f1ea]/15 font-medium"
                              : "text-[#9ca39b] hover:text-[#f4f1ea] border border-transparent"
                          }`}
                        >
                          All ({result.ingredients?.length ?? 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterCategory("high")}
                          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            filterCategory === "high"
                              ? "bg-rose-500/18 text-rose-300 border border-rose-500/35 font-medium"
                              : "text-[#9ca39b] hover:text-rose-300 border border-transparent"
                          }`}
                        >
                          High ({result.scoreBreakdown?.highConcernCount ?? 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterCategory("moderate")}
                          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            filterCategory === "moderate"
                              ? "bg-amber-500/18 text-amber-300 border border-amber-500/35 font-medium"
                              : "text-[#9ca39b] hover:text-amber-300 border border-transparent"
                          }`}
                        >
                          Moderate ({result.scoreBreakdown?.moderateConcernCount ?? 0})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFilterCategory("low")}
                          className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                            filterCategory === "low"
                              ? "bg-emerald-500/18 text-emerald-300 border border-emerald-500/35 font-medium"
                              : "text-[#9ca39b] hover:text-emerald-300 border border-transparent"
                          }`}
                        >
                          Clean ({result.scoreBreakdown?.lowConcernCount ?? 0})
                        </button>
                      </div>
                    </div>

                    <div className="p-4 sm:p-6">
                      <div className="space-y-3">
                        {filteredIngredients.length === 0 ? (
                          <div className="p-8 text-center text-zinc-500 text-sm">
                            No ingredients found in this risk category.
                          </div>
                        ) : (
                          filteredIngredients.map((ing: ScanIngredient, i: number) => {
                            const isExpanded = expandedIdx === i;
                            return (
                              <div
                                key={i}
                                className={`rounded-xl bg-zinc-950/40 border border-white/5 transition-all overflow-hidden ${getRiskBorder(
                                  ing.allergenConflict ? "high" : ing.riskLevel || "low"
                                )}`}
                              >
                                {/* Accordion Header */}
                                <button
                                  onClick={() => setExpandedIdx(isExpanded ? null : i)}
                                  className="w-full text-left p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors"
                                >
                                  <div className="min-w-0 flex-1">
                                    <h4 className="font-semibold text-zinc-100 text-sm truncate">
                                      {ing.name}
                                    </h4>
                                    <div className="text-xs text-zinc-500 capitalize mt-1 flex items-center gap-2">
                                      <span>{ing.normalisedName}</span>
                                      <span>•</span>
                                      <span className="truncate">{ing.category}</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 sm:gap-3">
                                    {ing.allergenConflict && (
                                      <Badge className="bg-red-600/25 text-red-200 border border-red-500/50 text-[10px] tracking-wider uppercase font-bold">
                                        Allergen
                                      </Badge>
                                    )}
                                    <Badge
                                      className={`${getRiskColor(
                                        ing.riskLevel || "low"
                                      )} border text-[10px] tracking-wider uppercase font-semibold`}
                                    >
                                      {ing.riskLevel}
                                    </Badge>
                                    <CaretDown
                                      size={14}
                                      className={`text-zinc-500 transition-transform duration-150 ${
                                        isExpanded ? "rotate-180" : ""
                                      }`}
                                    />
                                  </div>
                                </button>

                                {/* Accordion Body */}
                                <AnimatePresence initial={false}>
                                  {isExpanded && (
                                    <m.div
                                      initial={{ opacity: 0, y: -4 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0 }}
                                      transition={{ duration: 0.15, ease: "easeOut" }}
                                      className="border-t border-white/[0.06] bg-[#0b0c0e]/60"
                                    >
                                      <div className="p-4 space-y-4 text-xs md:text-sm">
                                        {/* Origin & Category Details */}
                                        <div className="grid grid-cols-2 gap-4 border-b border-white/5 pb-3">
                                          <div>
                                            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                                              Origin
                                            </span>
                                            <span className="text-zinc-300 font-medium capitalize">
                                              {ing.origin || "Unknown"}
                                            </span>
                                          </div>
                                          <div>
                                            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                                              Category
                                            </span>
                                            <span className="text-zinc-300 font-medium capitalize">
                                              {ing.category || "Unclassified"}
                                            </span>
                                          </div>
                                        </div>

                                        {/* Pros & Cons */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                          {ing.pros && ing.pros.length > 0 && (
                                            <div className="space-y-1.5">
                                              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider">
                                                Pros / Purpose
                                              </span>
                                              <ul className="list-disc list-inside text-zinc-400 space-y-1 pl-1">
                                                {ing.pros.map((pro, idx) => (
                                                  <li key={idx}>{pro}</li>
                                                ))}
                                              </ul>
                                            </div>
                                          )}
                                          {ing.cons && ing.cons.length > 0 && (
                                            <div className="space-y-1.5">
                                              <span className="text-[10px] font-semibold text-red-400 uppercase tracking-wider">
                                                Cons / Concerns
                                              </span>
                                              <ul className="list-disc list-inside text-zinc-400 space-y-1 pl-1">
                                                {ing.cons.map((con, idx) => (
                                                  <li key={idx}>{con}</li>
                                                ))}
                                              </ul>
                                            </div>
                                          )}
                                        </div>

                                        {/* Long-term Effects */}
                                        {((ing.longTermEffects?.positive &&
                                          ing.longTermEffects.positive.length > 0) ||
                                          (ing.longTermEffects?.negative &&
                                            ing.longTermEffects.negative.length > 0)) && (
                                          <div className="space-y-2 border-t border-white/5 pt-3">
                                            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider block">
                                              Long-term Exposure Profile
                                            </span>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-1">
                                              {ing.longTermEffects?.positive &&
                                                ing.longTermEffects.positive.length > 0 && (
                                                  <div>
                                                    <span className="text-[10px] text-emerald-500 font-semibold mb-1 block">
                                                      Positives
                                                    </span>
                                                    <p className="text-zinc-400 leading-relaxed pl-1">
                                                      {ing.longTermEffects.positive.join(", ")}
                                                    </p>
                                                  </div>
                                                )}
                                              {ing.longTermEffects?.negative &&
                                                ing.longTermEffects.negative.length > 0 && (
                                                  <div>
                                                    <span className="text-[10px] text-red-500 font-semibold mb-1 block">
                                                      Negatives
                                                    </span>
                                                    <p className="text-zinc-400 leading-relaxed pl-1">
                                                      {ing.longTermEffects.negative.join(", ")}
                                                    </p>
                                                  </div>
                                                )}
                                            </div>
                                          </div>
                                        )}

                                        {/* Counters */}
                                        {ing.counter?.needed &&
                                          (ing.counter.nutrients?.length ||
                                            ing.counter.suggestions?.length) && (
                                            <div className="p-3 rounded-lg bg-emerald-950/20 border border-emerald-500/10 space-y-2">
                                              <span className="text-[10px] font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                                                <Info size={12} />
                                                <span>Active Mitigating Actions</span>
                                              </span>
                                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
                                                {ing.counter.nutrients &&
                                                  ing.counter.nutrients.length > 0 && (
                                                    <div>
                                                      <span className="text-[10px] text-zinc-500 font-semibold block mb-0.5">
                                                        Counteractive Nutrients
                                                      </span>
                                                      <span className="text-zinc-300 font-medium">
                                                        {ing.counter.nutrients.join(", ")}
                                                      </span>
                                                    </div>
                                                  )}
                                                {ing.counter.suggestions &&
                                                  ing.counter.suggestions.length > 0 && (
                                                    <div>
                                                      <span className="text-[10px] text-zinc-500 font-semibold block mb-0.5">
                                                        Dietary Switches
                                                      </span>
                                                      <span className="text-zinc-300 font-medium">
                                                        {ing.counter.suggestions.join(", ")}
                                                      </span>
                                                    </div>
                                                  )}
                                              </div>
                                            </div>
                                          )}

                                        {/* Regulatory Monograph Citation */}
                                        {ing.citation && (
                                          <IngredientCitationCard citation={ing.citation} />
                                        )}

                                        {/* Did You Know */}
                                        {ing.didYouKnow && (
                                          <div className="text-xs text-[#9ca39b] bg-emerald-500/[0.06] border border-emerald-500/25 p-3 rounded-xl leading-relaxed mt-2 flex items-start gap-2">
                                            <Info size={14} className="text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                                            <span className="italic">{ing.didYouKnow}</span>
                                          </div>
                                        )}
                                      </div>
                                    </m.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </m.div>
              ) : (
                /* Above-the-Fold Quick Start & Health Guru Rail */
                <m.div
                  key="empty-state"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: "easeOut" }}
                  className="space-y-5"
                >
                  {/* 1-Click Starter Samples */}
                  <div className="rounded-2xl border border-[#f4f1ea]/[0.09] bg-[#101311] p-5 space-y-3.5 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Scan size={16} className="text-emerald-400" aria-hidden="true" />
                        <h3 className="text-sm font-semibold text-[#f4f1ea]">Try a Quick Assay</h3>
                      </div>
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#6b736b]">
                        1-Click Fill
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {STARTER_SAMPLES.map((sample) => (
                        <button
                          key={sample.name}
                          type="button"
                          onClick={() => loadStarterSample(sample)}
                          className="w-full group p-3 rounded-xl bg-[#080a09] hover:bg-[#161b18] border border-[#f4f1ea]/[0.07] hover:border-emerald-500/35 text-left transition-colors duration-150 flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#f4f1ea] group-hover:text-emerald-300 transition-colors block truncate">
                              {sample.name}
                            </span>
                            <span className="font-mono text-[10px] text-[#6b736b] mt-0.5 block">
                              {sample.tag}
                            </span>
                          </div>
                          <ArrowRight
                            size={14}
                            className="text-[#6b736b] group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-transform duration-150 shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Personal Safety & Health Guru Card */}
                  <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-[#101311] to-emerald-950/20 p-5 space-y-3.5 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 font-mono text-[10px] uppercase tracking-wider font-semibold">
                        <Sparkle size={12} weight="fill" aria-hidden="true" />
                        <span>Health Guru</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#9ca39b] tabular-nums">
                        {totalAllergensCount}A · {totalConditionsCount}C
                      </span>
                    </div>

                    <p className="text-xs text-[#9ca39b] leading-relaxed">
                      Cross-check food additives, hidden allergens, cleaner swaps, and medication interactions against your saved safety profile.
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleOpenGuruGeneral}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080a09] px-3.5 h-10 text-xs font-semibold transition-colors duration-150 cursor-pointer"
                      >
                        <ChatCircleDots size={14} weight="bold" aria-hidden="true" />
                        <span>Open Quick Drawer</span>
                      </button>
                      <Link
                        href="/guru"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#f4f1ea]/10 bg-[#080a09] hover:bg-[#161b18] px-3.5 h-10 text-xs font-medium text-[#f4f1ea] transition-colors duration-150"
                      >
                        <span>Full Console</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Floating Health Guru Trigger Button when inspecting a long report */}
      {result && (
        <button
          type="button"
          onClick={handleAskGuruAboutProduct}
          aria-label="Open Health Guru chat drawer"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-3 text-xs sm:text-sm font-semibold shadow-[0_10px_30px_-6px_rgba(16,185,129,0.55)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <Sparkle size={18} weight="fill" aria-hidden="true" />
          <span className="hidden sm:inline">Ask Health Guru</span>
        </button>
      )}

      {/* Lazy-Loaded Slide-Over Health Guru Drawer */}
      {hasOpenedGuru && (
        <GuruChatDrawer
          isOpen={isGuruOpen}
          onClose={() => setIsGuruOpen(false)}
          productContext={guruContext}
          initialPrompt={guruInitialPrompt}
        />
      )}
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
