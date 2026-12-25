// Looks up one medicine name on the FDA's public label database (openFDA: free, no key). Only the typed name is sent.
import type { BrandSummary } from './types';

const ENDPOINT = 'https://api.fda.gov/drug/label.json';
const TIMEOUT_MS = 8_000;

/** Salt words that follow the drug name and differ between labels. A leading one ("calcium carbonate") is the drug itself. */
const SALT_WORDS =
  /\s(?:hydrochloride|hydrobromide|hcl|sodium|potassium|calcium|magnesium|maleate|succinate|tartrate|besylate|mesylate|sulfate|phosphate|citrate|acetate|fumarate|bisulfate|malate|oxalate|pamoate|esylate|bromide|chloride|nitrate|gluconate|lactate|stearate|valerate|propionate|dipropionate|furoate|acetonide|tromethamine|olamine|meglumine|trisodium|anhydrous|monohydrate|dihydrate|trihydrate|hemihydrate|hemipentahydrate)\b/g;

const TRAILING_STRENGTH_RE =
  /\s+\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*(?:\s*(?:mg|mcg|ug|µg|g|ml|iu|%))?(?:\s*\/\s*\d+(?:[.,]\d+)?\s*(?:ml|mg))?$/i;

export interface LabelFound {
  name: string;
  ingredients: string[];
  url: string;
}

export type LabelResult = { state: 'found'; label: LabelFound } | { state: 'none' } | { state: 'failed' };

interface OpenFdaRow {
  set_id?: string;
  openfda?: { brand_name?: string[]; generic_name?: string[]; substance_name?: string[] };
}

const sessionCache = new Map<string, LabelResult>();

export function clearLabelLookupCache(): void {
  sessionCache.clear();
}

/** Strips a trailing dosage like "97/103" or "1 mg" when a medicine name remains before it. */
export function stripTrailingStrength(name: string): string {
  const cleaned = name.replace(/\s+/g, ' ').trim();
  const stripped = cleaned.replace(TRAILING_STRENGTH_RE, '').trim();
  return /[a-z]/i.test(stripped) ? stripped : cleaned;
}

function splitGenericIngredients(generic: string | undefined): string[] {
  if (!generic) return [];
  return generic
    .split(/\s+and\s+|[,;/+]/i)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
}

function toLabel(row: OpenFdaRow | undefined): LabelFound | null {
  const name = row?.openfda?.brand_name?.[0] ?? row?.openfda?.generic_name?.[0];
  const rawIngs = row?.openfda?.substance_name?.length
    ? row.openfda.substance_name.map((i) => i.toLowerCase())
    : splitGenericIngredients(row?.openfda?.generic_name?.[0]);
  const ingredients = [...new Set(rawIngs.map((i) => i.trim()).filter(Boolean))];
  if (!name || ingredients.length === 0) return null;
  const url = row?.set_id
    ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(row.set_id)}`
    : `https://dailymed.nlm.nih.gov/dailymed/search.cfm?labeltype=all&query=${encodeURIComponent(name)}`;
  return { name, ingredients, url };
}

function pickBestLabel(rows: readonly OpenFdaRow[], queryTerm: string): LabelFound | null {
  const wanted = queryTerm.toLowerCase();
  const scored = rows
    .map((row) => {
      const label = toLabel(row);
      if (!label) return null;
      const bName = (row.openfda?.brand_name?.[0] ?? '').toLowerCase();
      const gName = (row.openfda?.generic_name?.[0] ?? '').toLowerCase();
      const hasSubstances = Boolean(row.openfda?.substance_name?.length);
      const exact = bName === wanted || gName === wanted ? 4 : 0;
      const prefix = bName.startsWith(wanted) || gName.startsWith(wanted) ? 2 : 0;
      const score = exact + prefix + (hasSubstances ? 2 : 0) + (row.set_id ? 1 : 0);
      return { label, score };
    })
    .filter((x): x is { label: LabelFound; score: number } => x !== null)
    .sort((a, b) => b.score - a.score);
  return scored[0]?.label ?? null;
}

function buildSignal(signal?: AbortSignal): AbortSignal {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

export async function lookupLabel(
  name: string,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<LabelResult> {
  const baseInput = stripTrailingStrength(name);
  const term = baseInput.replace(/[^\p{L}\p{N} '-]/gu, ' ').trim();
  if (!term) return { state: 'none' };

  const cacheKey = term.toLowerCase();
  const useCache = fetcher === fetch;
  if (useCache && sessionCache.has(cacheKey)) return sessionCache.get(cacheKey)!;

  const search = `openfda.brand_name:"${term}" openfda.generic_name:"${term}"`;
  try {
    const res = await fetcher(`${ENDPOINT}?search=${encodeURIComponent(search)}&limit=5`, {
      signal: buildSignal(signal),
    });
    if (res.status === 404) {
      if (useCache) sessionCache.set(cacheKey, { state: 'none' });
      return { state: 'none' };
    }
    if (!res.ok) return { state: 'failed' };
    const body = (await res.json()) as { results?: OpenFdaRow[] };
    const label = pickBestLabel(body.results ?? [], term);
    const out: LabelResult = label ? { state: 'found', label } : { state: 'none' };
    if (useCache) sessionCache.set(cacheKey, out);
    return out;
  } catch {
    return { state: 'failed' };
  }
}

export function ingredientBaseName(ingredient: string): string {
  const base = ingredient.toLowerCase().replace(SALT_WORDS, ' ').replace(/\s+/g, ' ').trim();
  if (base === 'acetaminophen') return 'paracetamol';
  return base;
}

/** Cabinet medicines that hold an ingredient printed on the looked-up label. */
export function sameIngredient(label: LabelFound, cabinet: readonly BrandSummary[]): { brand: string; ingredient: string }[] {
  const wanted = new Set(label.ingredients.map(ingredientBaseName));
  return cabinet.flatMap((brand) => {
    const hit = brand.ingredients.find((i) => {
      const [main = '', alias = ''] = i.name.toLowerCase().split('(');
      return wanted.has(ingredientBaseName(main.trim())) || wanted.has(ingredientBaseName(alias.replace(')', '').trim()));
    });
    return hit ? [{ brand: brand.name, ingredient: hit.name }] : [];
  });
}
