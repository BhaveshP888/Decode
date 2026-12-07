"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export interface IngredientCitation {
  regulatoryBody: string;
  summary: string;
  citationUrl: string;
}

export interface ScanIngredient {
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
  citation?: IngredientCitation;
}

export interface AllergenAlert {
  hasConflict: boolean;
  conflictingAllergens: string[];
}

export interface ScanResult {
  overallScore: number;
  summary: string;
  scoreBreakdown: {
    highConcernCount: number;
    moderateConcernCount: number;
    lowConcernCount: number;
    biggestConcern: string;
    easiestFix: string;
  };
  allergenAlert?: AllergenAlert;
  ingredients: ScanIngredient[];
}

export interface BarcodeProduct {
  found: boolean;
  barcode?: string;
  productName?: string;
  ingredientsText?: string;
  imageUrl?: string;
  brands?: string;
  message?: string;
  hasIngredients?: boolean;
}

export type ScanMode = "text" | "photo" | "barcode";
export type FilterCategory = "all" | "high" | "moderate" | "low";

export const STARTER_SAMPLES = [
  {
    name: "Energy Drink",
    tag: "High Additives",
    ingredients:
      "Carbonated Water, Sugar, High Fructose Corn Syrup, Citric Acid, Taurine, Sodium Citrate, Panax Ginseng Extract, Potassium Sorbate, Sodium Benzoate, Caffeine, Niacinamide, Red 40, Sucralose, Pyridoxine Hydrochloride, Cyanocobalamin",
  },
  {
    name: "Barista Oat Milk",
    tag: "Clean Baseline",
    ingredients:
      "Oat Base (Water, Oats 10%), Low Erucic Acid Rapeseed Oil, Dipotassium Phosphate, Calcium Carbonate, Tricalcium Phosphate, Sea Salt, Dicalcium Phosphate, Riboflavin, Vitamin D2, Vitamin B12",
  },
  {
    name: "Cremora Sandwich Cookies",
    tag: "Ultra Processed",
    ingredients:
      "Unbleached Enriched Flour, Sugar, Palm Oil, Soybean Oil, Cocoa Processed with Alkali, High Fructose Corn Syrup, Baking Soda, Salt, Soy Lecithin, Vanillin Artificial Flavor, Chocolate",
  },
];

interface ScanContextValue {
  mode: ScanMode;
  setMode: (mode: ScanMode) => void;
  input: string;
  setInput: (value: string) => void;
  productName: string;
  setProductName: (value: string) => void;
  loading: boolean;
  result: ScanResult | null;
  error: string;
  setError: (value: string) => void;
  expandedIdx: number | null;
  setExpandedIdx: (idx: number | null) => void;
  filterCategory: FilterCategory;
  setFilterCategory: (cat: FilterCategory) => void;
  photoPreview: string | null;
  photoBase64: string | null;
  setPhotoData: (preview: string | null, base64: string | null) => void;
  barcodeQuery: string;
  setBarcodeQuery: (query: string) => void;
  barcodeLoading: boolean;
  barcodeProduct: BarcodeProduct | null;
  hasUnseenResult: boolean;
  markResultSeen: () => void;
  lookupBarcode: (codeToLookup?: string) => Promise<void>;
  startScan: () => Promise<void>;
  loadStarterSample: (sample: (typeof STARTER_SAMPLES)[number]) => void;
  resetScanResult: () => void;
}

interface ScanStatusValue {
  loading: boolean;
  hasUnseenResult: boolean;
}

const ScanStatusContext = createContext<ScanStatusValue | null>(null);
const ScanContext = createContext<ScanContextValue | null>(null);

/**
 * Root-mounted scan provider that preserves in-flight scan requests and results
 * across Next.js App Router page transitions.
 */
export function ScanProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ScanMode>("text");
  const [input, setInput] = useState("");
  const [productName, setProductName] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [filterCategory, setFilterCategory] = useState<FilterCategory>("all");

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);

  const [barcodeQuery, setBarcodeQuery] = useState("");
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeProduct, setBarcodeProduct] = useState<BarcodeProduct | null>(null);

  const [hasUnseenResult, setHasUnseenResult] = useState(false);
  const scanInFlightRef = useRef(false);

  const setPhotoData = useCallback((preview: string | null, base64: string | null) => {
    setPhotoPreview(preview);
    setPhotoBase64(base64);
  }, []);

  const markResultSeen = useCallback(() => {
    setHasUnseenResult(false);
  }, []);

  const lookupBarcode = useCallback(
    async (codeToLookup?: string) => {
      const code = (codeToLookup ?? barcodeQuery).trim();
      if (!code) return;

      setBarcodeLoading(true);
      setError("");
      setBarcodeProduct(null);

      try {
        const res = await fetch(`/api/barcode?code=${encodeURIComponent(code)}`);
        const data = (await res.json()) as BarcodeProduct;
        setBarcodeProduct(data);

        if (data.found && data.ingredientsText) {
          setInput(data.ingredientsText);
          if (data.productName) setProductName(data.productName);
        }
      } catch {
        setError("Unable to lookup barcode. Please check your internet connection.");
      } finally {
        setBarcodeLoading(false);
      }
    },
    [barcodeQuery]
  );

  const startScan = useCallback(async () => {
    if (scanInFlightRef.current) return;
    if (mode === "text" && !input.trim()) return;
    if (mode === "photo" && !photoBase64 && !input.trim()) {
      setError("Please select or capture a photo of the ingredients label first.");
      return;
    }
    if (mode === "barcode" && !input.trim() && !photoBase64) {
      setError("Please enter or look up a product barcode first.");
      return;
    }

    scanInFlightRef.current = true;
    setLoading(true);
    setError("");
    setResult(null);
    setExpandedIdx(null);
    setHasUnseenResult(false);

    try {
      const payload: Record<string, unknown> = {
        inputType: mode === "photo" ? "photo" : "text",
        productName: productName.trim() || undefined,
      };

      if (mode === "photo" && photoBase64) {
        payload.image = photoBase64;
        payload.mimeType = "image/jpeg";
        payload.rawInput = input.trim() || undefined;
      } else {
        payload.rawInput = input.trim();
      }

      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Failed to scan ingredients");
      }

      const parsed = (await res.json()) as ScanResult;
      setResult(parsed);
      setFilterCategory("all");
      if (typeof window !== "undefined" && window.location.pathname !== "/") {
        setHasUnseenResult(true);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      scanInFlightRef.current = false;
      setLoading(false);
    }
  }, [mode, input, productName, photoBase64]);

  const loadStarterSample = useCallback((sample: (typeof STARTER_SAMPLES)[number]) => {
    setMode("text");
    setProductName(sample.name);
    setInput(sample.ingredients);
    setError("");
  }, []);

  const resetScanResult = useCallback(() => {
    setResult(null);
    setError("");
    setExpandedIdx(null);
    setFilterCategory("all");
    setHasUnseenResult(false);
  }, []);

  const value = useMemo<ScanContextValue>(
    () => ({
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
      lookupBarcode,
      startScan,
      loadStarterSample,
      resetScanResult,
    }),
    [
      mode,
      input,
      productName,
      loading,
      result,
      error,
      expandedIdx,
      filterCategory,
      photoPreview,
      photoBase64,
      setPhotoData,
      barcodeQuery,
      barcodeLoading,
      barcodeProduct,
      hasUnseenResult,
      markResultSeen,
      lookupBarcode,
      startScan,
      loadStarterSample,
      resetScanResult,
    ]
  );

  const statusValue = useMemo<ScanStatusValue>(
    () => ({
      loading,
      hasUnseenResult,
    }),
    [loading, hasUnseenResult]
  );

  return (
    <ScanStatusContext.Provider value={statusValue}>
      <ScanContext.Provider value={value}>{children}</ScanContext.Provider>
    </ScanStatusContext.Provider>
  );
}

export function useScanStatus(): ScanStatusValue {
  const ctx = useContext(ScanStatusContext);
  if (!ctx) {
    throw new Error("useScanStatus must be used inside a ScanProvider");
  }
  return ctx;
}

export function useScan(): ScanContextValue {
  const ctx = useContext(ScanContext);
  if (!ctx) {
    throw new Error("useScan must be used inside a ScanProvider");
  }
  return ctx;
}
