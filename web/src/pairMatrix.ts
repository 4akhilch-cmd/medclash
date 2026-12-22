// Pair-coverage grid: every brand pair in the cabinet as a clash, "no clash in our data", or "not enough data".
import type { BrandSummary, ClashItem, ClashType, Severity } from './types';

export type PairState = Severity | 'none' | 'limited';

export interface PairCell {
  a: BrandSummary;
  b: BrandSummary;
  state: PairState;
  types: ClashType[];
  /** Ingredients on either side with no interaction data (see coverageQuery.ts). */
  unknown: string[];
}

export interface PairCounts {
  total: number;
  clash: number;
  none: number;
  limited: number;
}

export interface PairMatrix {
  brands: BrandSummary[];
  /** cells[i][j] for i < j; the diagonal and lower half are null. */
  cells: (PairCell | null)[][];
  pairs: PairCell[];
  counts: PairCounts;
}

/** A brand that was never looked up counts as a gap, never as covered. */
function gapsOf(brand: BrandSummary): string[] {
  return brand.unknownIngredients ?? [brand.name];
}

function stateOf(hits: ClashItem[], unknown: string[]): PairState {
  // A clash we did find outranks any gap in the rest of the data.
  if (hits.some((c) => c.severity === 'major')) return 'major';
  if (hits.length > 0) return 'moderate';
  return unknown.length > 0 ? 'limited' : 'none';
}

function cellFor(a: BrandSummary, b: BrandSummary, clashes: ClashItem[]): PairCell {
  const hits = clashes.filter((c) => c.brandKeys.includes(a.key) && c.brandKeys.includes(b.key));
  const unknown = [...new Set([...gapsOf(a), ...gapsOf(b)])];
  return { a, b, state: stateOf(hits, unknown), types: [...new Set(hits.map((c) => c.type))], unknown };
}

function countPairs(pairs: PairCell[]): PairCounts {
  const none = pairs.filter((p) => p.state === 'none').length;
  const limited = pairs.filter((p) => p.state === 'limited').length;
  return { total: pairs.length, clash: pairs.length - none - limited, none, limited };
}

/** Pairs with no clash found but too little data to say more. */
export function uncheckedPairs(brands: BrandSummary[], clashes: ClashItem[]): PairCell[] {
  return buildPairMatrix(brands, clashes).pairs.filter((p) => p.state === 'limited');
}

export function buildPairMatrix(brands: BrandSummary[], clashes: ClashItem[]): PairMatrix {
  const cells = brands.map((a, i) => brands.map((b, j) => (j > i ? cellFor(a, b, clashes) : null)));
  const pairs = cells.flat().filter((c): c is PairCell => c !== null);
  return { brands, cells, pairs, counts: countPairs(pairs) };
}
