// Maps live openFDA labels onto existing graph Ingredient nodes and tracks answer provenance.
import { extractStrengths } from './brandsExtMatch';
import { ingredientBaseName, lookupLabel, stripTrailingStrength, type LabelFound, type LabelResult } from './labelLookup';
import type { AnswerSource, BrandSummary, CountryCode } from './types';

export interface LiveMatchedIngredient {
  key: string;
  name: string;
  mg: number | null;
}

export interface LiveFdaBrandPlan {
  key: string;
  name: string;
  form: string;
  sourceUrl: string;
  country: CountryCode;
  matchedIngredients: LiveMatchedIngredient[];
  unmatchedIngredients: string[];
  answerSource: 'fda' | 'ai';
}

export type LiveLookupOutcome =
  | { state: 'found'; label: LabelFound; plan: LiveFdaBrandPlan }
  | { state: 'none' }
  | { state: 'failed' };

const INGREDIENT_SYNONYMS: Readonly<Record<string, string>> = {
  acetaminophen: 'paracetamol',
  frusemide: 'furosemide',
  salbutamol: 'albuterol',
  adrenaline: 'epinephrine',
  thyroxine: 'levothyroxine',
  'acetylsalicylic acid': 'aspirin',
};

const LIVE_SOURCE_PREFIX = 'openFDA live label';

export function liveBrandSourceValue(url: string): string {
  return url ? `${LIVE_SOURCE_PREFIX} (${url})` : LIVE_SOURCE_PREFIX;
}

export function isLiveBrandSource(source: string): boolean {
  return source.startsWith(LIVE_SOURCE_PREFIX);
}

function titleCaseWord(text: string): string {
  return text
    .trim()
    .split(/\s+/)
    .map((w) => (w ? `${w[0]!.toUpperCase()}${w.slice(1).toLowerCase()}` : ''))
    .join(' ');
}

function buildDisplayName(typedName: string, labelName: string): string {
  const trimmed = typedName.replace(/\s+/g, ' ').trim();
  const baseTyped = stripTrailingStrength(trimmed);
  const strengthTail = trimmed.slice(baseTyped.length).trim();
  const cleanLabel = labelName === labelName.toUpperCase() ? titleCaseWord(labelName) : labelName.trim();
  if (strengthTail) {
    const lead = baseTyped.length >= 2 && baseTyped === baseTyped.toLowerCase() ? titleCaseWord(baseTyped) : baseTyped;
    return `${lead || cleanLabel} ${strengthTail}`.trim();
  }
  if (trimmed.length >= 2 && trimmed !== trimmed.toLowerCase()) return trimmed;
  return cleanLabel || titleCaseWord(trimmed);
}

function buildCanonicalIndex(ingredientMap: ReadonlyMap<string, string>): Map<string, { key: string; name: string }> {
  const index = new Map<string, { key: string; name: string }>();
  const put = (token: string, entry: { key: string; name: string }) => {
    const clean = token.trim().toLowerCase();
    if (clean && !index.has(clean)) index.set(clean, entry);
    const compact = clean.replace(/[^a-z0-9]/g, '');
    if (compact && !index.has(compact)) index.set(compact, entry);
  };
  for (const [key, name] of ingredientMap.entries()) {
    const entry = { key, name };
    put(key, entry);
    const [main = '', alias = ''] = name.toLowerCase().split('(');
    put(ingredientBaseName(main), entry);
    if (alias) put(ingredientBaseName(alias.replace(')', '')), entry);
  }
  return index;
}

function resolveGraphIngredient(
  raw: string,
  index: ReadonlyMap<string, { key: string; name: string }>
): { key: string; name: string } | null {
  const base = ingredientBaseName(raw);
  const canonical = INGREDIENT_SYNONYMS[base] ?? base;
  const compact = canonical.replace(/[^a-z0-9]/g, '');
  const direct = index.get(canonical) ?? index.get(compact);
  if (direct) return direct;
  const firstWord = canonical.split(/\s+/)[0] ?? '';
  return firstWord.length >= 5 ? (index.get(firstWord) ?? null) : null;
}

/** Maps a live openFDA label onto the graph's Ingredient nodes without dropping unmapped ones. */
export function mapLabelToGraph(
  typedName: string,
  label: LabelFound,
  ingredientMap: ReadonlyMap<string, string>,
  country: CountryCode
): LiveFdaBrandPlan {
  const index = buildCanonicalIndex(ingredientMap);
  const matched: LiveMatchedIngredient[] = [];
  const seenKeys = new Set<string>();
  const unmatched: string[] = [];
  const seenUnmatched = new Set<string>();

  for (const raw of label.ingredients) {
    const hit = resolveGraphIngredient(raw, index);
    if (hit) {
      if (!seenKeys.has(hit.key)) {
        seenKeys.add(hit.key);
        matched.push({ key: hit.key, name: hit.name, mg: null });
      }
    } else {
      const display = titleCaseWord(ingredientBaseName(raw) || raw);
      const norm = display.toLowerCase();
      if (display && !seenUnmatched.has(norm)) {
        seenUnmatched.add(norm);
        unmatched.push(display);
      }
    }
  }

  if (matched.length === 1 && unmatched.length === 0) {
    const strengths = extractStrengths(typedName);
    if (strengths.length === 1) matched[0]!.mg = strengths[0]!;
  }

  const name = buildDisplayName(typedName, label.name);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '') || label.name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'med';
  return {
    key: `fda_${slug}`,
    name,
    form: 'Tablet',
    sourceUrl: label.url,
    country,
    matchedIngredients: matched,
    unmatchedIngredients: unmatched,
    answerSource: matched.length > 0 ? 'fda' : 'ai',
  };
}

/** Shared live openFDA lookup + worker preview path used by both Search and Paste a note. */
export async function lookupLiveMedicine(
  typedName: string,
  previewInGraph: (name: string, label: LabelFound) => Promise<LiveFdaBrandPlan>,
  options: { fetcher?: typeof fetch; signal?: AbortSignal } = {}
): Promise<LiveLookupOutcome> {
  const res: LabelResult = await lookupLabel(typedName, options.fetcher, options.signal);
  if (res.state !== 'found') return res;
  const plan = await previewInGraph(typedName, res.label);
  return { state: 'found', label: res.label, plan };
}

/** Short provenance tag for one medicine on the shelf. */
export function brandAnswerSource(brand: BrandSummary): AnswerSource {
  if (brand.answerSource) return brand.answerSource;
  if (isLiveBrandSource(brand.source)) {
    const unmapped = brand.liveUnmapped?.length ?? 0;
    return unmapped > 0 && unmapped >= brand.ingredients.length ? 'ai' : 'fda';
  }
  if (brand.extSource === 'us') return 'fda';
  return 'graph';
}

/** Short provenance tag for the shelf as a whole: never pretends graph certainty. */
export function shelfAnswerSource(brands: readonly BrandSummary[], hasAiOnlyAnswer = false): AnswerSource {
  if (brands.some((b) => brandAnswerSource(b) === 'ai')) return 'ai';
  if (brands.some((b) => brandAnswerSource(b) === 'fda')) return 'fda';
  if (hasAiOnlyAnswer) return 'ai';
  return 'graph';
}

/** True when any shelf medicine came from live openFDA with ingredients not in our 237-ingredient graph. */
export function liveBrandsNeedingAi(brands: readonly BrandSummary[]): BrandSummary[] {
  return brands.filter((b) => (b.liveUnmapped?.length ?? 0) > 0);
}
