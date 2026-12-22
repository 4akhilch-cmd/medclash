// Finds ingredient names in OCR text (exact, alias, then fuzzy) when the brand itself is not in the catalogue.
import { INGREDIENT_ALIASES } from './ocrIngredientAliases';
import {
  alphaOnly, levenshtein, normalizeOcrToken, PACKAGING_STOPWORDS, trigramOverlap,
} from './ocrText';
import type { OcrBrandMatch } from './ocrTypes';
import type { IngredientBrandGroup } from './types';

interface Candidate {
  raw: string;
  alpha: string;
}

interface IngredientHit {
  group: IngredientBrandGroup;
  score: number;
  matchedText: string;
}

type RecordHit = (group: IngredientBrandGroup, score: number, matchedText: string) => void;

interface MatchContext {
  groups: IngredientBrandGroup[];
  candidates: Candidate[];
  /** All letters of the text joined, so split foil words like "Rosu vastatin" still match. */
  collapsed: string;
  record: RecordHit;
}

/** Single words and joined runs of two or three neighbouring words. */
function collectCandidates(lines: string[]): Candidate[] {
  const seen = new Map<string, Candidate>();
  for (const line of lines) {
    const words = line.replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      for (let len = 1; len <= 3 && i + len <= words.length; len++) {
        const raw = words.slice(i, i + len).join(' ');
        const alpha = alphaOnly(normalizeOcrToken(raw));
        if (alpha.length < 4 || PACKAGING_STOPWORDS.has(alpha) || seen.has(alpha)) continue;
        seen.set(alpha, { raw, alpha });
      }
    }
  }
  return [...seen.values()];
}

function recordExactSubstrings({ groups, candidates, collapsed, record }: MatchContext): void {
  for (const group of groups) {
    const name = alphaOnly(group.name);
    if (name.length < 6 || !collapsed.includes(name)) continue;
    const exact = candidates.find((c) => c.alpha === name);
    const shown = exact ?? candidates.find((c) => c.alpha.includes(name) || name.includes(c.alpha));
    record(group, exact ? 0.98 : 0.96, shown?.raw ?? group.name);
  }
}

function aliasScore(alpha: string, alias: string): number {
  const long = alias.length >= 6;
  if (alpha === alias || (long && alpha.includes(alias))) return 0.94;
  if (isStem(alpha, alias)) return 0.86;
  return long && alpha.length >= 6 && levenshtein(alpha, alias) <= 1 ? 0.86 : 0;
}

function recordAliases({ groups, candidates, collapsed, record }: MatchContext): void {
  const byKey = new Map(groups.map((g) => [g.key.toLowerCase(), g]));
  for (const [alias, targetKey] of Object.entries(INGREDIENT_ALIASES)) {
    const group = byKey.get(targetKey);
    if (!group) continue;
    for (const c of candidates) {
      const score = aliasScore(c.alpha, alias);
      if (score > 0) record(group, score, c.raw);
    }
    if (alias.length >= 6 && collapsed.includes(alias)) {
      record(group, 0.92, candidates.find((c) => c.alpha.includes(alias))?.raw ?? alias);
    }
  }
}

/** Partial stems such as "omeprazo" for omeprazole or "etformn" for metformin. */
function isStem(word: string, name: string): boolean {
  if (word.length < 6 || name.length < 7) return false;
  if (!name.includes(word) && !word.includes(name)) return false;
  return Math.min(word.length, name.length) / Math.max(word.length, name.length) >= 0.6;
}

function editScore(word: string, name: string): number {
  if (Math.abs(word.length - name.length) > 2) return 0;
  const dist = levenshtein(word, name);
  const maxDist = Math.min(word.length, name.length) >= 7 ? 2 : 1;
  return dist <= maxDist ? Math.max(0.76, 0.92 - dist * 0.07) : 0;
}

function trigramScore(word: string, name: string): number {
  if (word.length < 6 || Math.abs(word.length - name.length) > 3 || word[0] !== name[0]) return 0;
  const overlap = trigramOverlap(word, name);
  return overlap >= 0.55 ? Math.min(0.84, overlap) : 0;
}

function fuzzyScore(word: string, name: string): number {
  if (word === name) return 0.98;
  if (isStem(word, name)) return 0.88;
  return editScore(word, name) || trigramScore(word, name);
}

function recordFuzzy({ groups, candidates, record }: MatchContext): void {
  const words = candidates.filter((c) => c.alpha.length >= 5);
  for (const group of groups) {
    const name = alphaOnly(group.name);
    if (name.length < 5) continue;
    for (const c of words) {
      const score = fuzzyScore(c.alpha, name);
      if (score > 0) record(group, score, c.raw);
    }
  }
}

function toMatch(hit: IngredientHit): OcrBrandMatch {
  return {
    brand: hit.group.brands[0]!,
    score: hit.score,
    matchedText: hit.matchedText,
    matchKind: 'ingredient',
    matchedIngredient: hit.group.name,
    alternatives: hit.group.brands.slice(0, 6),
  };
}

/** Drop shorter ingredients that only appeared as a substring inside a longer matched ingredient (e.g. ofloxacin inside ciprofloxacin). */
function dropShadowedSubstrings(hits: IngredientHit[], collapsed: string): IngredientHit[] {
  const names = hits.map((h) => alphaOnly(h.group.name));
  return hits.filter((_, idx) => {
    const shortName = names[idx]!;
    const parents = names.filter((n, j) => j !== idx && n.length > shortName.length && n.includes(shortName));
    if (parents.length === 0) return true;
    const stripped = parents.reduce((text, parent) => text.replaceAll(parent, ' '), collapsed);
    return stripped.includes(shortName);
  });
}

/** Match OCR text against every ingredient in the graph; each hit lists the top brands that contain it. */
export function matchIngredientsFromOcr(
  ocrText: string,
  ingredientGroups: IngredientBrandGroup[],
  maxMatches = 5
): OcrBrandMatch[] {
  const lines = ocrText.split(/\r?\n/);
  const best = new Map<string, IngredientHit>();
  const context: MatchContext = {
    groups: ingredientGroups.filter((g) => g.brands.length > 0),
    candidates: collectCandidates(lines),
    collapsed: alphaOnly(lines.map((l) => l.split(/\s+/).map(normalizeOcrToken).join(' ')).join(' ')),
    record: (group, score, matchedText) => {
      if (score > (best.get(group.key)?.score ?? 0)) best.set(group.key, { group, score, matchedText });
    },
  };
  recordExactSubstrings(context);
  recordAliases(context);
  recordFuzzy(context);
  const ranked = dropShadowedSubstrings([...best.values()], context.collapsed).sort(
    (a, b) => b.score - a.score || alphaOnly(b.group.name).length - alphaOnly(a.group.name).length
  );
  return ranked.slice(0, maxMatches).map(toMatch);
}
