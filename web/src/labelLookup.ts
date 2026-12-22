// Looks up one medicine name on the FDA's public label database (openFDA: free, no key). Only the typed name is sent.
import type { BrandSummary } from './types';

const ENDPOINT = 'https://api.fda.gov/drug/label.json';
const TIMEOUT_MS = 8_000;

/** Salt words that follow the drug name and differ between labels. A leading one ("calcium carbonate") is the drug itself. */
const SALT_WORDS =
  /\s(?:hydrochloride|hydrobromide|hcl|sodium|potassium|calcium|magnesium|maleate|succinate|tartrate|besylate|mesylate|sulfate|phosphate|citrate|acetate|fumarate|bisulfate|anhydrous|monohydrate|dihydrate|trihydrate)\b/g;

export interface LabelFound {
  name: string;
  ingredients: string[];
  url: string;
}

export type LabelResult = { state: 'found'; label: LabelFound } | { state: 'none' } | { state: 'failed' };

interface OpenFdaRow {
  set_id?: string;
  openfda?: { brand_name?: string[]; substance_name?: string[] };
}

function toLabel(row: OpenFdaRow | undefined): LabelFound | null {
  const name = row?.openfda?.brand_name?.[0];
  const ingredients = row?.openfda?.substance_name ?? [];
  if (!name || !row?.set_id || ingredients.length === 0) return null;
  const url = `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(row.set_id)}`;
  return { name, ingredients: ingredients.map((i) => i.toLowerCase()), url };
}

export async function lookupLabel(name: string, fetcher: typeof fetch = fetch): Promise<LabelResult> {
  const term = name.replace(/[^\p{L}\p{N} '-]/gu, ' ').trim();
  if (!term) return { state: 'none' };
  const search = `openfda.brand_name:"${term}" openfda.generic_name:"${term}"`;
  try {
    const res = await fetcher(`${ENDPOINT}?search=${encodeURIComponent(search)}&limit=5`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return { state: 'none' };
    if (!res.ok) return { state: 'failed' };
    const body = (await res.json()) as { results?: OpenFdaRow[] };
    const label = (body.results ?? []).map(toLabel).find((l) => l !== null);
    return label ? { state: 'found', label } : { state: 'none' };
  } catch {
    return { state: 'failed' };
  }
}

function baseName(ingredient: string): string {
  const base = ingredient.toLowerCase().replace(SALT_WORDS, ' ').replace(/\s+/g, ' ').trim();
  if (base === 'acetaminophen') return 'paracetamol';
  return base;
}

/** Cabinet medicines that hold an ingredient printed on the looked-up label. */
export function sameIngredient(label: LabelFound, cabinet: readonly BrandSummary[]): { brand: string; ingredient: string }[] {
  const wanted = new Set(label.ingredients.map(baseName));
  return cabinet.flatMap((brand) => {
    const hit = brand.ingredients.find((i) => {
      const [main = '', alias = ''] = i.name.toLowerCase().split('(');
      return wanted.has(baseName(main.trim())) || wanted.has(baseName(alias.replace(')', '').trim()));
    });
    return hit ? [{ brand: brand.name, ingredient: hit.name }] : [];
  });
}
