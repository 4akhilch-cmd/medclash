// Daily totals for supplement nutrients: shared by several products, or one product that is over the limit alone.
// Queries/nutrient_total.cypher gathers the products; this module adds them up against the adult upper limit.
import type { DoseMap } from './doseOverrides';

export type NutrientDisplayUnit = 'mg' | 'mcg';
export type NutrientOverBasis = 'daily' | 'one of each';
export type NutrientUnknownReason = 'missing_strength' | 'missing_dose' | 'no_limit';

export interface NutrientProduct {
  brand: string;
  brandKey: string;
  mg: number | null;
  dosesPerDay: number | null;
}

export interface NutrientEntryBase {
  ingredientKey: string;
  ingredient: string;
  limitMg: number | null;
  displayUnit: NutrientDisplayUnit;
  limitNote: string;
  source: string;
  products: NutrientProduct[];
  /** Daily total when all strengths and doses are known, or 1-of-each total when basis is 'one of each'. */
  totalMg: number | null;
  /** Sum of 1 unit of each product when all product strengths are known, else null. */
  oneOfEachMg: number | null;
}

export interface NutrientOverItem extends NutrientEntryBase {
  limitMg: number;
  totalMg: number;
  basis: NutrientOverBasis;
}

export interface NutrientWithinItem extends NutrientEntryBase {
  limitMg: number;
  totalMg: number;
  basis: 'daily';
}

export interface NutrientUnknownItem extends NutrientEntryBase {
  reason: NutrientUnknownReason;
  reasons: NutrientUnknownReason[];
}

export interface NutrientTotals {
  over: NutrientOverItem[];
  within: NutrientWithinItem[];
  unknown: NutrientUnknownItem[];
}

export const EMPTY_NUTRIENT_TOTALS: NutrientTotals = { over: [], within: [], unknown: [] };

const round6 = (n: number): number => Math.round(n * 1e6) / 1e6;

function formatNumber(n: number): string {
  const clean = Math.round(n * 100) / 100;
  return clean.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Formats an amount stored in mg: 0.025 mg -> "25 mcg", or "1,000 IU (25 mcg)" for vitamin D. */
export function formatNutrientAmount(
  mg: number,
  displayUnit?: string,
  ingredientKey?: string
): string {
  const key = (ingredientKey ?? '').toLowerCase();
  if (key === 'vitamind3' || key === 'vitamind' || key === 'vitamin_d') {
    const mcg = round6(mg * 1000);
    const iu = Math.round(mcg * 40);
    return `${iu.toLocaleString('en-US')} IU (${formatNumber(mcg)} mcg)`;
  }
  const unit = displayUnit ?? (mg > 0 && mg < 1 ? 'mcg' : 'mg');
  if (unit === 'mcg') {
    return `${formatNumber(round6(mg * 1000))} mcg`;
  }
  return `${formatNumber(round6(mg))} mg`;
}

function toPosNum(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

function parseProducts(raw: unknown, dosesByKey?: DoseMap): NutrientProduct[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, NutrientProduct>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const brandKey = String(rec.brand_key ?? rec.brandKey ?? '');
    if (!brandKey) continue;
    const hasOverride = Boolean(dosesByKey && Object.prototype.hasOwnProperty.call(dosesByKey, brandKey));
    const dpd = hasOverride ? toPosNum(dosesByKey![brandKey]) : toPosNum(rec.doses_per_day ?? rec.dosesPerDay);
    byKey.set(brandKey, {
      brand: String(rec.brand ?? brandKey),
      brandKey,
      mg: toPosNum(rec.mg),
      dosesPerDay: dpd,
    });
  }
  return [...byKey.values()].sort((a, b) => a.brand.localeCompare(b.brand));
}

function classifyEntry(base: Omit<NutrientEntryBase, 'totalMg' | 'oneOfEachMg'>): {
  bucket: 'over' | 'within' | 'unknown';
  item: NutrientOverItem | NutrientWithinItem | NutrientUnknownItem;
} {
  const missingStrength = base.products.some((p) => p.mg === null);
  const missingDose = base.products.some((p) => p.dosesPerDay === null);
  const knownOneOfEach = round6(base.products.reduce((acc, p) => acc + (p.mg ?? 0), 0));
  const oneOfEachMg = missingStrength ? null : knownOneOfEach;
  const dailyTotal =
    !missingStrength && !missingDose
      ? round6(base.products.reduce((acc, p) => acc + p.mg! * p.dosesPerDay!, 0))
      : null;

  if (base.limitMg !== null) {
    if (dailyTotal !== null) {
      if (dailyTotal > base.limitMg) {
        return {
          bucket: 'over',
          item: { ...base, limitMg: base.limitMg, totalMg: dailyTotal, oneOfEachMg, basis: 'daily' },
        };
      }
      return {
        bucket: 'within',
        item: { ...base, limitMg: base.limitMg, totalMg: dailyTotal, oneOfEachMg, basis: 'daily' },
      };
    }
    // Missing doses (or even a missing strength on another product), but 1 of each known product already passes the limit.
    if (knownOneOfEach > base.limitMg) {
      return {
        bucket: 'over',
        item: { ...base, limitMg: base.limitMg, totalMg: knownOneOfEach, oneOfEachMg, basis: 'one of each' },
      };
    }
  }

  const reasons: NutrientUnknownReason[] = [];
  if (base.limitMg === null) reasons.push('no_limit');
  if (missingStrength) reasons.push('missing_strength');
  if (missingDose) reasons.push('missing_dose');
  const reason: NutrientUnknownReason = reasons[0] ?? 'missing_dose';
  return {
    bucket: 'unknown',
    item: { ...base, totalMg: dailyTotal, oneOfEachMg, reason, reasons },
  };
}

/** Converts queries/nutrient_total.cypher rows into over, within, and unknown buckets, applying any custom doses. */
export function buildNutrientTotals(
  rows: readonly Record<string, unknown>[],
  dosesByKey?: DoseMap
): NutrientTotals {
  const over: NutrientOverItem[] = [];
  const within: NutrientWithinItem[] = [];
  const unknown: NutrientUnknownItem[] = [];

  for (const row of rows) {
    const products = parseProducts(row.products, dosesByKey);
    if (products.length === 0) continue;
    const rawUnit = String(row.display_unit ?? row.displayUnit ?? 'mg').toLowerCase();
    const base = {
      ingredientKey: String(row.ingredient_key ?? row.ingredientKey ?? ''),
      ingredient: String(row.ingredient ?? ''),
      limitMg: toPosNum(row.max_daily_mg ?? row.limitMg),
      displayUnit: (rawUnit === 'mcg' ? 'mcg' : 'mg') as NutrientDisplayUnit,
      limitNote: String(row.limit_note ?? row.limitNote ?? ''),
      source: String(row.source ?? ''),
      products,
    };
    const res = classifyEntry(base);
    // One product is worth a line only when it passes the limit by itself.
    if (products.length === 1 && res.bucket !== 'over') continue;
    if (res.bucket === 'over') over.push(res.item as NutrientOverItem);
    else if (res.bucket === 'within') within.push(res.item as NutrientWithinItem);
    else unknown.push(res.item as NutrientUnknownItem);
  }

  const byName = (a: NutrientEntryBase, b: NutrientEntryBase) => a.ingredient.localeCompare(b.ingredient);
  over.sort(byName);
  within.sort(byName);
  unknown.sort(byName);
  return { over, within, unknown };
}

/** Recomputes nutrient buckets when the user changes session doses in the cabinet. */
export function applyDoseOverridesToNutrients(
  nutrients: NutrientTotals | undefined,
  dosesByKey: DoseMap
): NutrientTotals | undefined {
  if (!nutrients) return nutrients;
  const all = [...nutrients.over, ...nutrients.within, ...nutrients.unknown];
  if (all.length === 0) return nutrients;
  const rows = all.map((entry) => ({
    ingredientKey: entry.ingredientKey,
    ingredient: entry.ingredient,
    limitMg: entry.limitMg,
    displayUnit: entry.displayUnit,
    limitNote: entry.limitNote,
    source: entry.source,
    products: entry.products,
  }));
  return buildNutrientTotals(rows, dosesByKey);
}
