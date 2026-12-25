import { normalizeBrandKey } from './trigram';

export interface ParsedCabinetHash {
  brandKeys: string[];
  foodKeys: string[];
}

export function encodeCabinetHash(
  brandKeys: string[],
  foodKeys: string[],
  country?: string
): string {
  const parts: string[] = [];
  if (brandKeys.length > 0) {
    parts.push(`cabinet=${brandKeys.map(encodeURIComponent).join(',')}`);
  }
  if (foodKeys.length > 0) {
    parts.push(`foods=${foodKeys.map(encodeURIComponent).join(',')}`);
  }
  if (parts.length > 0 && country) {
    parts.push(`country=${encodeURIComponent(country)}`);
  }
  return parts.length > 0 ? `#${parts.join('&')}` : '';
}

function slugKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/** Extracts raw brand keys from `#cabinet=...` before filtering, so `x...` keys can be hydrated first. */
export function extractRawCabinetBrandKeys(hash: string): string[] {
  const cleaned = hash.replace(/^#/, '').trim();
  if (!cleaned || !cleaned.includes('cabinet=')) return [];
  const params = new URLSearchParams(cleaned);
  return (params.get('cabinet') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseCabinetHash(
  hash: string,
  allBrandKeys: string[],
  allFoodKeys: string[]
): ParsedCabinetHash | null {
  const cleaned = hash.replace(/^#/, '').trim();
  if (!cleaned || (!cleaned.includes('cabinet=') && !cleaned.includes('foods='))) {
    return null;
  }

  const brandLookup = new Map<string, string>();
  for (const k of allBrandKeys) {
    brandLookup.set(k.toLowerCase(), k);
    brandLookup.set(normalizeBrandKey(k), k);
    brandLookup.set(slugKey(k), k);
  }

  const foodLookup = new Map<string, string>();
  for (const fk of allFoodKeys) {
    foodLookup.set(fk.toLowerCase(), fk);
    foodLookup.set(normalizeBrandKey(fk), fk);
    foodLookup.set(slugKey(fk), fk);
  }

  const params = new URLSearchParams(cleaned);
  const rawBrands = (params.get('cabinet') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const rawFoods = (params.get('foods') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const brandKeys: string[] = [];
  for (const raw of rawBrands) {
    const match =
      brandLookup.get(raw.toLowerCase()) ??
      brandLookup.get(normalizeBrandKey(raw)) ??
      brandLookup.get(slugKey(raw));
    if (match && !brandKeys.includes(match)) {
      brandKeys.push(match);
    }
  }

  const foodKeys: string[] = [];
  for (const raw of rawFoods) {
    const norm = slugKey(raw);
    let match =
      foodLookup.get(raw.toLowerCase()) ??
      foodLookup.get(normalizeBrandKey(raw)) ??
      foodLookup.get(norm);
    if (!match) {
      match = allFoodKeys.find((fk) => slugKey(fk).includes(norm));
    }
    if (match && !foodKeys.includes(match)) {
      foodKeys.push(match);
    }
  }

  if (brandKeys.length === 0 && foodKeys.length === 0) return null;
  return { brandKeys, foodKeys };
}
