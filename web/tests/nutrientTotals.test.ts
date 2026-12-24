import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import {
  applyDoseOverridesToNutrients,
  buildNutrientTotals,
  formatNutrientAmount,
} from '../src/nutrientTotals';
import { buildPairMatrix } from '../src/pairMatrix';

const here = path.dirname(fileURLToPath(import.meta.url));
const wasm = fs.readFileSync(path.resolve(here, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));

describe('nutrientTotals pure logic and formatter', () => {
  it('formats mcg and vitamin D IU cleanly', () => {
    expect(formatNutrientAmount(0.025, 'mcg')).toBe('25 mcg');
    expect(formatNutrientAmount(0.025, 'mcg', 'vitamind3')).toBe('1,000 IU (25 mcg)');
    expect(formatNutrientAmount(0.1, 'mcg', 'vitamind3')).toBe('4,000 IU (100 mcg)');
    expect(formatNutrientAmount(45, 'mg', 'iron')).toBe('45 mg');
    expect(formatNutrientAmount(2000, 'mg', 'vitaminc')).toBe('2,000 mg');
  });

  it('classifies over, within, missing dose, missing strength, and no limit', () => {
    const res = buildNutrientTotals([
      {
        ingredient_key: 'zinc',
        ingredient: 'Zinc',
        max_daily_mg: 40,
        display_unit: 'mg',
        limit_note: '',
        source: 'https://example.org',
        products: [
          { brand: 'Multi', brand_key: 'multi', mg: 15, doses_per_day: 1 },
          { brand: 'Zinc 30', brand_key: 'zinc30', mg: 30, doses_per_day: 1 },
        ],
      },
      {
        ingredient_key: 'vitaminc',
        ingredient: 'Vitamin C',
        max_daily_mg: 2000,
        display_unit: 'mg',
        limit_note: '',
        source: 'https://example.org',
        products: [
          { brand: 'Multi', brand_key: 'multi', mg: 60, doses_per_day: 1 },
          { brand: 'Vit C 500', brand_key: 'vitc500', mg: 500, doses_per_day: 2 },
        ],
      },
      {
        ingredient_key: 'iron',
        ingredient: 'Iron',
        max_daily_mg: 45,
        display_unit: 'mg',
        limit_note: '',
        source: 'https://example.org',
        products: [
          { brand: 'Multi', brand_key: 'multi', mg: 18, doses_per_day: null },
          { brand: 'Prenatal', brand_key: 'prenatal', mg: 20, doses_per_day: null },
        ],
      },
      {
        ingredient_key: 'vitamina',
        ingredient: 'Vitamin A',
        max_daily_mg: 3,
        display_unit: 'mcg',
        limit_note: 'Preformed only',
        source: 'https://example.org',
        products: [
          { brand: 'Multi', brand_key: 'multi', mg: 0.75, doses_per_day: 1 },
          { brand: 'Hair', brand_key: 'hair', mg: null, doses_per_day: 1 },
        ],
      },
      {
        ingredient_key: 'biotin',
        ingredient: 'Biotin',
        max_daily_mg: null,
        display_unit: 'mcg',
        limit_note: 'No adult upper limit published.',
        source: 'https://example.org',
        products: [
          { brand: 'Multi', brand_key: 'multi', mg: 0.03, doses_per_day: 1 },
          { brand: 'Biotin 5000', brand_key: 'biotin5000', mg: 5, doses_per_day: 1 },
        ],
      },
    ]);

    expect(res.over).toHaveLength(1);
    expect(res.over[0]).toMatchObject({ ingredientKey: 'zinc', totalMg: 45, limitMg: 40, basis: 'daily' });

    expect(res.within).toHaveLength(1);
    expect(res.within[0]).toMatchObject({ ingredientKey: 'vitaminc', totalMg: 1060, limitMg: 2000, basis: 'daily' });

    expect(res.unknown.map((u) => [u.ingredientKey, u.reason])).toEqual([
      ['biotin', 'no_limit'],
      ['iron', 'missing_dose'],
      ['vitamina', 'missing_strength'],
    ]);
  });

  it('flags missing doses as over with basis "one of each" when 1 of each already passes the limit', () => {
    const res = buildNutrientTotals([
      {
        ingredient_key: 'zinc',
        ingredient: 'Zinc',
        max_daily_mg: 40,
        display_unit: 'mg',
        limit_note: '',
        source: 'https://example.org',
        products: [
          { brand: 'Centrum Adults', brand_key: 'centrumadults', mg: 11, doses_per_day: null },
          { brand: 'Nature Made Zinc 30 mg Tablet', brand_key: 'naturemadezinc30', mg: 30, doses_per_day: null },
        ],
      },
    ]);
    expect(res.over).toHaveLength(1);
    expect(res.over[0]).toMatchObject({
      ingredientKey: 'zinc',
      totalMg: 41,
      oneOfEachMg: 41,
      basis: 'one of each',
    });
    expect(res.unknown).toHaveLength(0);
  });

  it('catches three products that pass the limit only together (not any pair)', () => {
    // 18 + 18 = 36 <= 45, 18 + 15 = 33 <= 45, but 18 + 18 + 15 = 51 > 45
    const res = buildNutrientTotals([
      {
        ingredient_key: 'iron',
        ingredient: 'Iron',
        max_daily_mg: 45,
        display_unit: 'mg',
        limit_note: '',
        source: 'https://example.org',
        products: [
          { brand: 'Prod A', brand_key: 'a', mg: 18, doses_per_day: 1 },
          { brand: 'Prod B', brand_key: 'b', mg: 18, doses_per_day: 1 },
          { brand: 'Prod C', brand_key: 'c', mg: 15, doses_per_day: 1 },
        ],
      },
    ]);
    expect(res.over).toHaveLength(1);
    expect(res.over[0]).toMatchObject({ ingredientKey: 'iron', totalMg: 51, limitMg: 45, basis: 'daily' });
    expect(res.over[0]!.products).toHaveLength(3);
  });

  it('applies custom dose overrides to reclassify unknown/within into over', () => {
    const initial = buildNutrientTotals([
      {
        ingredient_key: 'vitamind3',
        ingredient: 'Vitamin D3',
        max_daily_mg: 0.1,
        display_unit: 'mcg',
        limit_note: '',
        source: 'https://example.org',
        products: [
          { brand: 'Multi', brand_key: 'multi', mg: 0.025, doses_per_day: null },
          { brand: 'Vit D 2000', brand_key: 'd2000', mg: 0.05, doses_per_day: null },
        ],
      },
    ]);
    expect(initial.unknown).toHaveLength(1);

    const within = applyDoseOverridesToNutrients(initial, { multi: 1, d2000: 1 })!;
    expect(within.within).toHaveLength(1);
    expect(within.within[0]!.totalMg).toBe(0.075);

    const over = applyDoseOverridesToNutrients(initial, { multi: 1, d2000: 2 })!;
    expect(over.over).toHaveLength(1);
    expect(over.over[0]).toMatchObject({ totalMg: 0.125, basis: 'daily' });
  });
});

describe('live Relate WASM graph: supplements and existing Mom cabinets', () => {
  const usDb = bootNodeDb(wasm, undefined, 'us');
  const inDb = bootNodeDb(wasm, undefined, 'in');

  it('keeps ten US supplements from raising duplicate_ingredient red cards and sums three vitamin D products together', () => {
    // 3 vitamin D products: Centrum Adults (0.025) + Emergen-C (0.025) + Vit D 2000 IU (0.05) = 0.1 mg (within at 1 each)
    // Add Nature's Bounty Hair Skin & Nails (0.008333 mg/caplet) -> 0.108333 mg > 0.1 mg limit!
    const cabinet = [
      'centrumadults',
      'emergencimmuneplus',
      'vitamind32000iu',
      'naturesbountyhairskinnails',
      'naturemadevitaminc500',
      'naturemadesuperbcomplex',
      'naturemadevitaminb121000',
      'naturesbountybiotin5000',
      'naturemadefishoilomega31200',
      'naturemadezinc30',
    ];
    const check = usDb.checkCabinet(cabinet, [], '', {
      centrumadults: 1,
      emergencimmuneplus: 1,
      vitamind32000iu: 1,
      naturesbountyhairskinnails: 1,
      naturemadevitaminc500: 1,
      naturemadesuperbcomplex: 1,
      naturemadevitaminb121000: 1,
      naturesbountybiotin5000: 1,
      naturemadefishoilomega31200: 1,
      naturemadezinc30: 1,
    });
    expect(check.clashes.filter((c) => c.type === 'duplicate_ingredient')).toHaveLength(0);
    expect(check.nutrients.over.some((n) => n.ingredientKey === 'vitamind3')).toBe(true);
    expect(check.nutrients.over.some((n) => n.ingredientKey === 'zinc')).toBe(true);
    expect(check.nutrients.unknown.some((n) => n.ingredientKey === 'biotin' && n.reason === 'no_limit')).toBe(true);
  });

  it('never calls a supplement + medicine pair "no clash" when there is no interaction data', () => {
    const brands = usDb.getBrandsByKeys(['naturesbountybiotin5000', 'lipitor20']);
    const check = usDb.checkCabinet(['naturesbountybiotin5000', 'lipitor20'], []);
    const matrix = buildPairMatrix(brands, check.clashes, check.swapRefusal);
    expect(matrix.pairs).toHaveLength(1);
    expect(matrix.pairs[0]!.state).toBe('limited');
    expect(matrix.pairs[0]!.unknown).toContain('Biotin');
  });

  it('finds US supplements for "vitamin d", "vit c", "omega 3", and "zinc tablet"', () => {
    expect(usDb.searchBrands('vitamin d', 5).results.some((b) => /vitamin d/i.test(b.name))).toBe(true);
    expect(usDb.searchBrands('vit c', 5).results.some((b) => /vitamin c|emergen-c/i.test(b.name))).toBe(true);
    expect(usDb.searchBrands('omega 3', 5).results.some((b) => /omega-3|fish oil/i.test(b.name))).toBe(true);
    expect(usDb.searchBrands('zinc tablet', 5).results.some((b) => /zinc/i.test(b.name))).toBe(true);
  });

  it('preserves existing Mom paracetamol/acetaminophen daily totals: 4,100 mg (IN) and 4,300 mg (US)', () => {
    const inMom = inDb.listPeople().find((p) => p.name === 'Mom')!;
    const inRes = inDb.checkCabinet(inMom.brands.map((b) => b.key), [], 'Mom');
    const inDup = inRes.clashes.find((c) => c.type === 'duplicate_ingredient');
    expect(inDup?.detail).toContain('4,100 mg/day');

    const usMom = usDb.listPeople().find((p) => p.name === 'Mom')!;
    const usRes = usDb.checkCabinet(usMom.brands.map((b) => b.key), [], 'Mom');
    const usDup = usRes.clashes.find((c) => c.type === 'duplicate_ingredient');
    expect(usDup?.detail).toContain('4,300 mg/day');
  });
});

describe('one product and the Indian pack', () => {
  const row = (mg: number) => ({
    ingredient_key: 'vitamind3',
    ingredient: 'Vitamin D3',
    max_daily_mg: 0.1,
    display_unit: 'mcg',
    limit_note: '',
    source: 'https://example.org',
    products: [{ brand: 'D3', brand_key: 'd3', mg, doses_per_day: 1 }],
  });

  it('reports one product only when it passes the limit alone', () => {
    expect(buildNutrientTotals([row(0.125)]).over).toHaveLength(1);
    const calm = buildNutrientTotals([row(0.025)]);
    expect(calm.over.length + calm.within.length + calm.unknown.length).toBe(0);
  });

  it('adds up a real Indian supplement shelf', async () => {
    const db = bootNodeDb(wasm, undefined, 'in');
    const keys = ['vitamind35000iugeneric', 'atozns', 'zincovit', 'ashwagandhaksm66', 'creatinemonohydrate', 'shilajitgeneric'];
    const res = db.checkCabinet(keys, []);
    expect(res.clashes).toHaveLength(0);
    const d3 = res.nutrients.over.find((n) => n.ingredientKey === 'vitamind3');
    expect(d3?.totalMg).toBeCloseTo(0.14, 5);
    expect(d3?.basis).toBe('one of each');
    expect(res.nutrients.over.map((n) => n.ingredientKey)).not.toContain('zinc');
    const thyroid = db.checkCabinet(['ashwagandhaksm66', 'thyronorm50'], []);
    expect(thyroid.clashes.length).toBeGreaterThan(0);
  });
});
