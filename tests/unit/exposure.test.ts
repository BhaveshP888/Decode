import { describe, expect, it } from 'bun:test';

import {
  computeExposureTelemetry,
  filterExposureItems,
  filterScanHistory,
  getScoreRiskTier,
  type ExposureItemRecord,
  type ExposureScanRecord,
} from '@/lib/exposure';

const makeExposureItem = (
  overrides: Omit<Partial<ExposureItemRecord>, 'ingredient'> & {
    ingredient?: Partial<ExposureItemRecord['ingredient']>;
  } = {}
): ExposureItemRecord => {
  const { ingredient, ...rest } = overrides;
  return {
    id: rest.id ?? 'exp-1',
    exposureCount: rest.exposureCount ?? 3,
    trend: rest.trend ?? 'stable',
    lastSeenAt: rest.lastSeenAt ?? '2026-12-01T10:00:00.000Z',
    ingredient: {
      id: ingredient?.id ?? 'ing-1',
      name: ingredient?.name ?? 'Sodium Benzoate',
      origin: ingredient?.origin ?? 'Synthetic preservative',
      category: ingredient?.category ?? 'Preservative',
      pros: ingredient?.pros ?? [],
      cons: ingredient?.cons ?? ['May irritate sensitive stomachs'],
      longTermNeg: ingredient?.longTermNeg ?? ['Potential benzene formation with vitamin C'],
      riskLevel: ingredient?.riskLevel ?? 'high',
      counterNeeded: ingredient?.counterNeeded ?? true,
      counterNutrients: ingredient?.counterNutrients ?? ['Vitamin C'],
      counterSuggestions: ingredient?.counterSuggestions ?? ['Avoid pairing with citrus'],
      didYouKnow: ingredient?.didYouKnow ?? 'Commonly coded as E211.',
    },
  };
};

const makeScanRecord = (
  overrides: Partial<ExposureScanRecord> = {}
): ExposureScanRecord => ({
  id: overrides.id ?? 'scan-1',
  productName: overrides.productName ?? 'Sparkling Citrus Soda',
  inputType: overrides.inputType ?? 'text',
  rawInput: overrides.rawInput ?? 'Carbonated Water, Sugar, Sodium Benzoate',
  overallScore: overrides.overallScore ?? 6.5,
  summary: overrides.summary ?? 'Contains synthetic sweetener and preservative.',
  createdAt: overrides.createdAt ?? '2026-12-01T10:00:00.000Z',
  reportJson: overrides.reportJson ?? null,
  ingredients: overrides.ingredients ?? [
    {
      ingredient: {
        id: 'ing-1',
        name: 'Sodium Benzoate',
        aliases: ['E211'],
        origin: 'Synthetic preservative',
        category: 'Preservative',
        pros: [],
        cons: ['May irritate sensitive stomachs'],
        longTermPos: [],
        longTermNeg: ['Potential benzene formation with vitamin C'],
        riskLevel: 'high',
        counterNeeded: true,
        counterNutrients: ['Vitamin C'],
        counterSuggestions: ['Pair with antioxidant-rich whole foods'],
        didYouKnow: 'Commonly coded as E211.',
      },
    },
  ],
});

describe('getScoreRiskTier', () => {
  it('classifies boundary purity scores into clean, moderate, and high risk tiers', () => {
    expect(getScoreRiskTier(10)).toBe('low');
    expect(getScoreRiskTier(7.0)).toBe('low');
    expect(getScoreRiskTier(6.9)).toBe('moderate');
    expect(getScoreRiskTier(4.0)).toBe('moderate');
    expect(getScoreRiskTier(3.9)).toBe('high');
    expect(getScoreRiskTier(0)).toBe('high');
  });
});

describe('computeExposureTelemetry', () => {
  it('returns zeroed telemetry for empty scans and exposures', () => {
    expect(computeExposureTelemetry([], [])).toEqual({
      totalScans: 0,
      averageScore: 0,
      cleanScansCount: 0,
      moderateScansCount: 0,
      highRiskScansCount: 0,
      cleanRatio: 0,
      highRiskExposureCount: 0,
      topExposure: null,
    });
  });

  it('aggregates scores, tier counts, clean ratio, and prioritizes high-risk top exposure', () => {
    const scans = [
      { overallScore: 8.6 },
      { overallScore: 7.0 },
      { overallScore: 5.4 },
      { overallScore: 3.4 },
    ];
    const exposures = [
      makeExposureItem({
        id: 'exp-low',
        exposureCount: 12,
        ingredient: { id: 'ing-low', name: 'Citric Acid', riskLevel: 'low' },
      }),
      makeExposureItem({
        id: 'exp-mod',
        exposureCount: 7,
        ingredient: { id: 'ing-mod', name: 'Carrageenan', riskLevel: 'moderate' },
      }),
      makeExposureItem({
        id: 'exp-high',
        exposureCount: 4,
        ingredient: { id: 'ing-high', name: 'Red 40', riskLevel: 'high' },
      }),
    ];

    const result = computeExposureTelemetry(scans, exposures);
    expect(result).toEqual({
      totalScans: 4,
      averageScore: 6.1,
      cleanScansCount: 2,
      moderateScansCount: 1,
      highRiskScansCount: 1,
      cleanRatio: 50,
      highRiskExposureCount: 1,
      topExposure: {
        name: 'Red 40',
        count: 4,
        riskLevel: 'high',
      },
    });
  });

  it('falls back to moderate and then low exposures when no high-risk additive exists', () => {
    const moderateFirst = computeExposureTelemetry(
      [{ overallScore: 6.0 }],
      [
        makeExposureItem({
          exposureCount: 9,
          ingredient: { name: 'Ascorbic Acid', riskLevel: 'low' },
        }),
        makeExposureItem({
          exposureCount: 5,
          ingredient: { name: 'Xanthan Gum', riskLevel: 'moderate' },
        }),
      ]
    );
    expect(moderateFirst.topExposure).toEqual({
      name: 'Xanthan Gum',
      count: 5,
      riskLevel: 'moderate',
    });

    const lowOnly = computeExposureTelemetry(
      [{ overallScore: 9.0 }],
      [
        makeExposureItem({
          exposureCount: 2,
          ingredient: { name: 'Sea Salt', riskLevel: 'low' },
        }),
      ]
    );
    expect(lowOnly.topExposure).toEqual({
      name: 'Sea Salt',
      count: 2,
      riskLevel: 'low',
    });
  });
});

describe('filterExposureItems', () => {
  const items = [
    makeExposureItem({
      id: '1',
      ingredient: {
        id: 'i1',
        name: 'Sodium Benzoate',
        category: 'Preservative',
        origin: 'Synthetic benzene salt',
        riskLevel: 'high',
      },
    }),
    makeExposureItem({
      id: '2',
      ingredient: {
        id: 'i2',
        name: 'Soy Lecithin',
        category: 'Emulsifier',
        origin: 'Processed soybean oil',
        riskLevel: 'moderate',
      },
    }),
    makeExposureItem({
      id: '3',
      ingredient: {
        id: 'i3',
        name: 'Oat Fiber',
        category: 'Dietary Fiber',
        origin: 'Whole grain oats',
        riskLevel: 'low',
      },
    }),
  ];

  it('filters by risk tier and matches query across name, category, and origin case-insensitively', () => {
    expect(filterExposureItems(items, '', 'all')).toHaveLength(3);
    expect(filterExposureItems(items, '', 'high').map((i) => i.id)).toEqual(['1']);
    expect(filterExposureItems(items, 'EMULSIFIER', 'all').map((i) => i.id)).toEqual(['2']);
    expect(filterExposureItems(items, 'whole grain', 'low').map((i) => i.id)).toEqual(['3']);
    expect(filterExposureItems(items, 'benzoate', 'low')).toHaveLength(0);
  });
});

describe('filterScanHistory', () => {
  const scans = [
    makeScanRecord({
      id: 's1',
      productName: 'Berry Energy Fizz',
      overallScore: 3.1,
      summary: 'High synthetic dye load.',
      rawInput: 'Water, Red 40, Sucralose',
      ingredients: [
        {
          ingredient: {
            id: 'i1',
            name: 'Red 40',
            aliases: [],
            origin: 'Petroleum dye',
            category: 'Colorant',
            pros: [],
            cons: [],
            longTermPos: [],
            longTermNeg: [],
            riskLevel: 'high',
            counterNeeded: false,
            counterNutrients: [],
            counterSuggestions: [],
            didYouKnow: '',
          },
        },
      ],
    }),
    makeScanRecord({
      id: 's2',
      productName: 'Almond Granola Bar',
      overallScore: 6.4,
      summary: 'Moderate refined syrup content.',
      rawInput: 'Oats, Almonds, Tapioca Syrup',
      ingredients: [],
    }),
    makeScanRecord({
      id: 's3',
      productName: null,
      overallScore: 8.8,
      summary: 'Clean minimally processed staple.',
      rawInput: 'Organic Rolled Oats, Chia Seeds',
      ingredients: [],
    }),
  ];

  it('filters by score risk tier and matches productName, summary, rawInput, and ingredient names', () => {
    expect(filterScanHistory(scans, '', 'all')).toHaveLength(3);
    expect(filterScanHistory(scans, '', 'high').map((s) => s.id)).toEqual(['s1']);
    expect(filterScanHistory(scans, '', 'moderate').map((s) => s.id)).toEqual(['s2']);
    expect(filterScanHistory(scans, '', 'low').map((s) => s.id)).toEqual(['s3']);

    expect(filterScanHistory(scans, 'red 40', 'all').map((s) => s.id)).toEqual(['s1']);
    expect(filterScanHistory(scans, 'refined syrup', 'moderate').map((s) => s.id)).toEqual(['s2']);
    expect(filterScanHistory(scans, 'chia seeds', 'low').map((s) => s.id)).toEqual(['s3']);
    expect(filterScanHistory(scans, 'berry', 'low')).toHaveLength(0);
  });
});
