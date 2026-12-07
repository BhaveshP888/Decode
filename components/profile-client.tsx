"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle,
  FirstAidKit,
  FloppyDisk,
  Heartbeat,
  Leaf,
  Plus,
  ShieldWarning,
  Sparkle,
  Warning,
  X,
} from "@phosphor-icons/react";

import Navbar from "@/components/navbar";
import { Button } from "@/components/ui/button";

interface ChipOption {
  id: string;
  label: string;
}

export interface ProfileRecord {
  id?: string;
  allergens: string[];
  dietaryRegimes: string[];
  healthConditions: string[];
}

interface ProfileApiResponse {
  profile: ProfileRecord | null;
  error?: string;
}

interface ProfileClientProps {
  initialProfile?: ProfileRecord | null;
}

const COMMON_ALLERGENS: ChipOption[] = [
  { id: "peanuts", label: "Peanuts" },
  { id: "tree_nuts", label: "Tree Nuts" },
  { id: "dairy", label: "Dairy" },
  { id: "gluten", label: "Gluten" },
  { id: "soy", label: "Soy" },
  { id: "eggs", label: "Eggs" },
  { id: "shellfish", label: "Shellfish" },
  { id: "fish", label: "Fish" },
  { id: "sesame", label: "Sesame" },
  { id: "sulfites", label: "Sulfites" },
];

const DIETARY_REGIMES: ChipOption[] = [
  { id: "vegan", label: "Vegan" },
  { id: "vegetarian", label: "Vegetarian" },
  { id: "keto", label: "Keto" },
  { id: "clean_label", label: "Clean Label" },
  { id: "low_sodium", label: "Low Sodium" },
  { id: "diabetic_friendly", label: "Diabetic Friendly" },
];

const HEALTH_CONDITIONS: ChipOption[] = [
  { id: "diabetes", label: "Diabetes" },
  { id: "hypertension", label: "Hypertension" },
  { id: "celiac", label: "Celiac Disease" },
  { id: "lactose_intolerance", label: "Lactose Intolerance" },
  { id: "pregnancy", label: "Pregnancy" },
];

const COMMON_ALLERGEN_IDS = new Set(COMMON_ALLERGENS.map((item) => item.id));
const COMMON_CONDITION_IDS = new Set(HEALTH_CONDITIONS.map((item) => item.id));

function formatTagLabel(tag: string): string {
  return tag
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function ProfileClient({ initialProfile }: ProfileClientProps) {
  const [allergens, setAllergens] = useState<string[]>(initialProfile?.allergens ?? []);
  const [customAllergenInput, setCustomAllergenInput] = useState("");
  const [dietaryRegimes, setDietaryRegimes] = useState<string[]>(
    initialProfile?.dietaryRegimes ?? []
  );
  const [healthConditions, setHealthConditions] = useState<string[]>(
    initialProfile?.healthConditions ?? []
  );
  const [customConditionInput, setCustomConditionInput] = useState("");

  const [isLoading, setIsLoading] = useState(initialProfile === undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (initialProfile !== undefined) {
      return;
    }

    const controller = new AbortController();

    async function loadProfile() {
      try {
        const res = await fetch("/api/profile", { signal: controller.signal });
        if (res.status === 401) {
          setErrorMessage("Please sign in to load and save your personalized Health Profile.");
          return;
        }
        if (!res.ok) {
          throw new Error("Unable to load your health profile.");
        }
        const data = (await res.json()) as ProfileApiResponse;
        if (data.profile) {
          setAllergens(data.profile.allergens ?? []);
          setDietaryRegimes(data.profile.dietaryRegimes ?? []);
          setHealthConditions(data.profile.healthConditions ?? []);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to fetch your health profile."
        );
      } finally {
        setIsLoading(false);
      }
    }

    loadProfile();
    return () => controller.abort();
  }, [initialProfile]);

  const toggleItem = (
    value: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setSaveSuccess(false);
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]
    );
  };

  const handleAddCustomAllergen = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = customAllergenInput.trim().toLowerCase();
    if (!normalized) return;

    setSaveSuccess(false);
    setAllergens((prev) => (prev.includes(normalized) ? prev : [...prev, normalized]));
    setCustomAllergenInput("");
  };

  const handleRemoveAllergen = (tag: string) => {
    setSaveSuccess(false);
    setAllergens((prev) => prev.filter((item) => item !== tag));
  };

  const handleAddCustomCondition = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = customConditionInput.trim();
    if (!trimmed) return;

    const alreadyPresent = healthConditions.some(
      (item) => item.toLowerCase() === trimmed.toLowerCase()
    );
    setSaveSuccess(false);
    if (!alreadyPresent) {
      setHealthConditions((prev) => [...prev, trimmed]);
    }
    setCustomConditionInput("");
  };

  const handleRemoveCondition = (tag: string) => {
    setSaveSuccess(false);
    setHealthConditions((prev) => prev.filter((item) => item !== tag));
  };

  const handleSaveProfile = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    setErrorMessage("");

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allergens,
          dietaryRegimes,
          healthConditions,
        }),
      });

      const data = (await res.json()) as ProfileApiResponse;

      if (res.status === 401) {
        throw new Error("Please sign in to save changes to your Health Profile.");
      }

      if (!res.ok) {
        throw new Error(data.error || "Failed to save health profile.");
      }

      if (data.profile) {
        setAllergens(data.profile.allergens ?? []);
        setDietaryRegimes(data.profile.dietaryRegimes ?? []);
        setHealthConditions(data.profile.healthConditions ?? []);
      }

      setSaveSuccess(true);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred while saving."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const customAllergens = allergens.filter((tag) => !COMMON_ALLERGEN_IDS.has(tag));
  const customConditions = healthConditions.filter(
    (tag) => !COMMON_CONDITION_IDS.has(tag.toLowerCase())
  );

  return (
    <div className="min-h-[100dvh] bg-[#080a09] bg-assay-grid text-[#f4f1ea] font-sans selection:bg-emerald-500/25">
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 md:px-10 py-8 sm:py-10 space-y-8">
        {/* Page Header + Primary Actions */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#f4f1ea]/[0.08] pb-6">
          <div className="space-y-2">
            <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-emerald-400 flex items-center gap-1.5">
              <FirstAidKit size={13} weight="fill" aria-hidden="true" />
              <span>Personal Safety &amp; Allergen Guard</span>
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.25rem] tracking-tight text-[#f4f1ea] leading-[1.02]">
              Health <span className="italic text-emerald-400">Profile.</span>
            </h1>
            <p className="text-[#9ca39b] text-sm sm:text-base max-w-2xl leading-relaxed">
              Configure your allergens, dietary regimes, and health conditions. Every decoded label and Health Guru consultation automatically evaluates these guards.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/guru"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#f4f1ea]/[0.09] bg-[#101311] hover:bg-[#161b18] px-4 h-10 text-xs font-medium text-[#f4f1ea] transition-colors"
            >
              <Sparkle size={14} weight="fill" className="text-emerald-400" aria-hidden="true" />
              <span>Ask Health Guru</span>
            </Link>

            <Button
              type="button"
              onClick={handleSaveProfile}
              disabled={isSaving || isLoading}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#080a09] font-semibold px-5 h-10 gap-2 shadow-[0_0_24px_-6px_rgba(52,211,153,0.4)] cursor-pointer"
            >
              {isSaving ? (
                <>
                  <span className="w-4 h-4 border-2 border-[#080a09]/30 border-t-[#080a09] rounded-full animate-spin" />
                  <span>Saving Profile…</span>
                </>
              ) : (
                <>
                  <FloppyDisk size={16} weight="bold" aria-hidden="true" />
                  <span>Save Health Profile</span>
                </>
              )}
            </Button>
          </div>
        </header>

        {/* Feedback Banners */}
        {saveSuccess && (
          <div
            role="status"
            className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3.5 flex items-center gap-3 text-sm text-emerald-200"
          >
            <CheckCircle size={20} weight="fill" className="text-emerald-400 shrink-0" />
            <span>
              Health profile saved. Future scans and Health Guru consultations are synced with your
              latest preferences.
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/35 bg-rose-500/10 px-4 py-3.5 flex items-center gap-3 text-sm text-rose-200"
          >
            <Warning size={20} weight="fill" className="text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-5 animate-pulse">
            <div className="h-44 rounded-2xl border border-[#f4f1ea]/[0.06] bg-[#101311]" />
            <div className="h-36 rounded-2xl border border-[#f4f1ea]/[0.06] bg-[#101311]" />
            <div className="h-36 rounded-2xl border border-[#f4f1ea]/[0.06] bg-[#101311]" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Section 1: Allergens */}
            <section className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 space-y-5 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#f4f1ea] flex items-center gap-2">
                    <ShieldWarning size={18} weight="fill" className="text-rose-400" aria-hidden="true" />
                    <span>Allergens (Strict Conflict Precedence)</span>
                  </h2>
                  <p className="text-xs text-[#9ca39b]">
                    Matching ingredients trigger a full-width high-contrast safety alert on every scan.
                  </p>
                </div>
                <span className="rounded-lg border border-[#f4f1ea]/10 bg-[#080a09] px-3 py-1 font-mono text-xs font-medium text-[#9ca39b] tabular-nums">
                  {allergens.length} selected
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {COMMON_ALLERGENS.map((item) => {
                  const isSelected = allergens.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleItem(item.id, setAllergens)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 h-10 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-rose-500/60 bg-rose-500/15 text-rose-200"
                          : "border-[#f4f1ea]/10 bg-[#080a09] text-[#9ca39b] hover:border-[#f4f1ea]/20 hover:text-[#f4f1ea]"
                      }`}
                    >
                      {isSelected && <Check size={13} weight="bold" className="text-rose-300" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Allergen Chips */}
              {customAllergens.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6b736b]">
                    Custom Allergens
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {customAllergens.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-1 text-xs font-medium text-rose-200"
                      >
                        <span>{formatTagLabel(tag)}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAllergen(tag)}
                          aria-label={`Remove custom allergen ${tag}`}
                          className="text-rose-300/80 hover:text-white cursor-pointer"
                        >
                          <X size={12} weight="bold" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Allergen Input */}
              <form
                onSubmit={handleAddCustomAllergen}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t border-[#f4f1ea]/[0.07]"
              >
                <input
                  type="text"
                  value={customAllergenInput}
                  onChange={(event) => setCustomAllergenInput(event.target.value)}
                  placeholder="Add custom allergen (e.g. mustard, lupin, red 40)..."
                  aria-label="Custom allergen"
                  className="flex-1 h-10 rounded-xl border border-[#f4f1ea]/[0.09] bg-[#080a09] px-3.5 text-xs sm:text-sm text-[#f4f1ea] placeholder:text-[#6b736b] focus:outline-none focus:border-emerald-500/45 transition-colors"
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={!customAllergenInput.trim()}
                  className="h-10 rounded-xl border-[#f4f1ea]/10 bg-[#161b18] hover:bg-[#1d2420] text-[#f4f1ea] text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Plus size={14} weight="bold" />
                  <span>Add Allergen</span>
                </Button>
              </form>
            </section>

            {/* Section 2: Dietary Regimes */}
            <section className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 space-y-4 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#f4f1ea] flex items-center gap-2">
                    <Leaf size={18} weight="fill" className="text-emerald-400" aria-hidden="true" />
                    <span>Dietary Regimes</span>
                  </h2>
                  <p className="text-xs text-[#9ca39b]">
                    Tailor ingredient flags and cleaner swap recommendations to your eating pattern.
                  </p>
                </div>
                <span className="rounded-lg border border-[#f4f1ea]/10 bg-[#080a09] px-3 py-1 font-mono text-xs font-medium text-[#9ca39b] tabular-nums">
                  {dietaryRegimes.length} selected
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {DIETARY_REGIMES.map((item) => {
                  const isSelected = dietaryRegimes.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleItem(item.id, setDietaryRegimes)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 h-10 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-emerald-500/55 bg-emerald-500/15 text-emerald-200"
                          : "border-[#f4f1ea]/10 bg-[#080a09] text-[#9ca39b] hover:border-[#f4f1ea]/20 hover:text-[#f4f1ea]"
                      }`}
                    >
                      {isSelected && <Check size={13} weight="bold" className="text-emerald-300" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 3: Health Conditions (Presets + Custom Input) */}
            <section className="rounded-2xl border border-[#f4f1ea]/[0.08] bg-[#101311] p-6 space-y-5 shadow-[inset_0_1px_0_rgba(244,241,234,0.03)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#f4f1ea] flex items-center gap-2">
                    <Heartbeat size={18} weight="fill" className="text-amber-400" aria-hidden="true" />
                    <span>Health Conditions</span>
                  </h2>
                  <p className="text-xs text-[#9ca39b]">
                    Surface relevant additive cautions, glycemic considerations, and dietary notes.
                  </p>
                </div>
                <span className="rounded-lg border border-[#f4f1ea]/10 bg-[#080a09] px-3 py-1 font-mono text-xs font-medium text-[#9ca39b] tabular-nums">
                  {healthConditions.length} selected
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {HEALTH_CONDITIONS.map((item) => {
                  const isSelected = healthConditions.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleItem(item.id, setHealthConditions)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 h-10 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected
                          ? "border-amber-500/55 bg-amber-500/15 text-amber-200"
                          : "border-[#f4f1ea]/10 bg-[#080a09] text-[#9ca39b] hover:border-[#f4f1ea]/20 hover:text-[#f4f1ea]"
                      }`}
                    >
                      {isSelected && <Check size={13} weight="bold" className="text-amber-300" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Custom Health Condition Chips */}
              {customConditions.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6b736b]">
                    Custom Health Conditions
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {customConditions.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/40 px-3 py-1 text-xs font-medium text-amber-200"
                      >
                        <span>{formatTagLabel(tag)}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveCondition(tag)}
                          aria-label={`Remove custom health condition ${tag}`}
                          className="text-amber-300/80 hover:text-white cursor-pointer"
                        >
                          <X size={12} weight="bold" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Custom Health Condition Input */}
              <form
                onSubmit={handleAddCustomCondition}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t border-[#f4f1ea]/[0.07]"
              >
                <input
                  type="text"
                  value={customConditionInput}
                  onChange={(event) => setCustomConditionInput(event.target.value)}
                  placeholder="Add custom condition (e.g. PCOS, GERD, hypothyroidism, gout)..."
                  aria-label="Custom health condition"
                  className="flex-1 h-10 rounded-xl border border-[#f4f1ea]/[0.09] bg-[#080a09] px-3.5 text-xs sm:text-sm text-[#f4f1ea] placeholder:text-[#6b736b] focus:outline-none focus:border-amber-500/45 transition-colors"
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={!customConditionInput.trim()}
                  className="h-10 rounded-xl border-[#f4f1ea]/10 bg-[#161b18] hover:bg-[#1d2420] text-[#f4f1ea] text-xs font-semibold gap-1.5 cursor-pointer"
                >
                  <Plus size={14} weight="bold" />
                  <span>Add Condition</span>
                </Button>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
