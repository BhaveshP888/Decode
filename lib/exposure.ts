export type ExposureRiskFilter = 'all' | 'high' | 'moderate' | 'low';

export interface ExposureItemRecord {
  id: string;
  exposureCount: number;
  trend: string;
  lastSeenAt: Date | string;
  ingredient: {
    id: string;
    name: string;
    origin: string;
    category: string;
    pros: string[];
    cons: string[];
    longTermNeg: string[];
    riskLevel: string;
    counterNeeded: boolean;
    counterNutrients: string[];
    counterSuggestions: string[];
    didYouKnow: string;
  };
}

export interface ExposureScanRecord {
  id: string;
  productName: string | null;
  inputType: string;
  rawInput: string;
  overallScore: number;
  summary: string;
  createdAt: Date | string;
  reportJson?: unknown;
  ingredients: {
    ingredient: {
      id: string;
      name: string;
      aliases?: string[];
      origin?: string;
      category?: string;
      pros?: string[];
      cons?: string[];
      longTermPos?: string[];
      longTermNeg?: string[];
      riskLevel?: string;
      counterNeeded?: boolean;
      counterNutrients?: string[];
      counterSuggestions?: string[];
      didYouKnow?: string;
    };
  }[];
}

export interface ExposureTelemetry {
  totalScans: number;
  averageScore: number;
  cleanScansCount: number;
  moderateScansCount: number;
  highRiskScansCount: number;
  cleanRatio: number;
  highRiskExposureCount: number;
  topExposure: {
    name: string;
    count: number;
    riskLevel: string;
  } | null;
}

export function getScoreRiskTier(score: number): 'low' | 'moderate' | 'high' {
  if (score >= 7.0) return 'low';
  if (score >= 4.0) return 'moderate';
  return 'high';
}

export function computeExposureTelemetry(
  scans: ReadonlyArray<Pick<ExposureScanRecord, 'overallScore'>>,
  exposures: ReadonlyArray<Pick<ExposureItemRecord, 'exposureCount' | 'ingredient'>>
): ExposureTelemetry {
  const totalScans = scans.length;
  const cleanScansCount = scans.filter((s) => s.overallScore >= 7.0).length;
  const moderateScansCount = scans.filter(
    (s) => s.overallScore >= 4.0 && s.overallScore < 7.0
  ).length;
  const highRiskScansCount = scans.filter((s) => s.overallScore < 4.0).length;

  const totalScore = scans.reduce((sum, s) => sum + (Number.isFinite(s.overallScore) ? s.overallScore : 0), 0);
  const averageScore = totalScans > 0 ? Number((totalScore / totalScans).toFixed(1)) : 0;
  const cleanRatio = totalScans > 0 ? Math.round((cleanScansCount / totalScans) * 100) : 0;

  const highRiskExposureCount = exposures.filter(
    (e) => e.ingredient.riskLevel === 'high'
  ).length;

  const preferredTop =
    exposures.find((e) => e.ingredient.riskLevel === 'high') ??
    exposures.find((e) => e.ingredient.riskLevel === 'moderate') ??
    exposures[0] ??
    null;

  return {
    totalScans,
    averageScore,
    cleanScansCount,
    moderateScansCount,
    highRiskScansCount,
    cleanRatio,
    highRiskExposureCount,
    topExposure: preferredTop
      ? {
          name: preferredTop.ingredient.name,
          count: preferredTop.exposureCount,
          riskLevel: preferredTop.ingredient.riskLevel,
        }
      : null,
  };
}

export function filterExposureItems(
  exposures: ReadonlyArray<ExposureItemRecord>,
  query: string,
  riskFilter: ExposureRiskFilter
): ExposureItemRecord[] {
  const q = query.trim().toLowerCase();
  return exposures.filter((exp) => {
    if (riskFilter !== 'all' && exp.ingredient.riskLevel !== riskFilter) {
      return false;
    }
    if (!q) return true;
    return (
      exp.ingredient.name.toLowerCase().includes(q) ||
      exp.ingredient.category.toLowerCase().includes(q) ||
      exp.ingredient.origin.toLowerCase().includes(q)
    );
  });
}

export function filterScanHistory(
  scans: ReadonlyArray<ExposureScanRecord>,
  query: string,
  riskFilter: ExposureRiskFilter
): ExposureScanRecord[] {
  const q = query.trim().toLowerCase();
  return scans.filter((scan) => {
    if (riskFilter !== 'all' && getScoreRiskTier(scan.overallScore) !== riskFilter) {
      return false;
    }
    if (!q) return true;
    const matchesProduct = (scan.productName ?? '').toLowerCase().includes(q);
    const matchesSummary = scan.summary.toLowerCase().includes(q);
    const matchesRaw = scan.rawInput.toLowerCase().includes(q);
    const matchesIngredient = scan.ingredients.some((si) =>
      si.ingredient.name.toLowerCase().includes(q)
    );
    return matchesProduct || matchesSummary || matchesRaw || matchesIngredient;
  });
}
