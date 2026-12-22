// Shortlists brands for one block of OCR text with the graph's trigram vector index, plus an ingredient fallback.
import type { MedClashDb } from './db';
import { matchIngredientsFromOcr } from './ocrIngredients';
import { alphaOnly, normalizeKey, normalizeOcrToken, PACKAGING_STOPWORDS, trigramOverlap } from './ocrText';
import type { OcrBrandMatch } from './ocrTypes';
import type { BrandSummary } from './types';

function lineTokens(rawLine: string): string[] {
  return rawLine
    .replace(/[-_•·|/,+:()[\]]+/g, ' ')
    .replace(/[^A-Za-z0-9 &]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(normalizeOcrToken)
    .filter((t) => t.length > 0 && !PACKAGING_STOPWORDS.has(t.toLowerCase()));
}

/** One to three word phrases worth searching, most prominent (start of line) first. */
function linePhrases(tokens: string[]): string[] {
  const phrases: string[] = [];
  if (tokens.length >= 2) phrases.push(tokens.slice(0, 2).join(' '));
  if (tokens.length >= 3) phrases.push(tokens.slice(0, 3).join(' '));
  tokens.forEach((first, i) => {
    if (/^\d+$/.test(first)) return;
    if (first.length >= 4) phrases.push(first);
    if (i + 1 < tokens.length) phrases.push(tokens.slice(i, i + 2).join(' '));
    if (i + 2 < tokens.length) phrases.push(tokens.slice(i, i + 3).join(' '));
  });
  return phrases;
}

function buildCandidatePhrases(rawText: string): string[] {
  const byKey = new Map<string, string>();
  for (const phrase of rawText.split(/\r?\n/).flatMap((line) => linePhrases(lineTokens(line)))) {
    const key = normalizeKey(phrase);
    if (key.length < 3 || /^\d+$/.test(key) || byKey.has(key)) continue;
    byKey.set(key, phrase);
  }
  return [...byKey.values()];
}

/** Rejects short words that only look like a brand ("chez" is not Chexid, "25" is not Aten-H 25). */
function passesShortWordGuard(phraseAlpha: string, brandAlpha: string): boolean {
  if (phraseAlpha.length < 4) return false;
  const short = Math.min(phraseAlpha.length, brandAlpha.length) === 4;
  const overlap = brandAlpha.length >= 4 ? trigramOverlap(phraseAlpha, brandAlpha) : 0;
  if (overlap < (short ? 0.65 : 0.48)) return false;
  return !short || phraseAlpha[0] === brandAlpha[0];
}

function isStrongPrefix(phrase: string, brandName: string): boolean {
  if (alphaOnly(brandName).length < 4) return false;
  const a = normalizeKey(phrase);
  const b = normalizeKey(brandName);
  return a.startsWith(b) || b.startsWith(a);
}

/** Score of a phrase against one search result, or 0 when it is not a believable match. */
function scorePhrase(phrase: string, brand: BrandSummary): number {
  const raw = Math.min(1, Math.max(0, brand.score ?? 0));
  const phraseAlpha = alphaOnly(phrase);
  const brandAlpha = alphaOnly(brand.name);
  if (normalizeKey(phrase) === normalizeKey(brand.name)) {
    return /\d/.test(brand.name) && phraseAlpha.length < 4 ? 0 : Math.min(1, Math.max(raw, 0.99));
  }
  if (!passesShortWordGuard(phraseAlpha, brandAlpha)) return 0;
  const overlap = trigramOverlap(phrase, brand.name);
  const fuzzy =
    (raw >= 0.62 && overlap >= 0.45) ||
    (raw >= 0.55 && overlap >= 0.5 && phraseAlpha[0] === brandAlpha[0]);
  return fuzzy || isStrongPrefix(phrase, brand.name) ? Math.min(0.98, Math.max(raw, overlap)) : 0;
}

function searchBrandMatches(ocrText: string, db: MedClashDb): OcrBrandMatch[] {
  const best = new Map<string, OcrBrandMatch>();
  for (const phrase of buildCandidatePhrases(ocrText)) {
    for (const brand of db.searchBrands(phrase, 4).results) {
      const score = scorePhrase(phrase, brand);
      if (score > (best.get(brand.key)?.score ?? 0)) {
        best.set(brand.key, { brand, score, matchedText: phrase, matchKind: 'brand' });
      }
    }
  }
  return [...best.values()].sort((a, b) =>
    Math.abs(b.score - a.score) > 0.03
      ? b.score - a.score
      : (b.brand.popular ?? 0) - (a.brand.popular ?? 0)
  );
}

function dedupe(matches: OcrBrandMatch[], max: number): OcrBrandMatch[] {
  const brands = new Set<string>();
  const ingredients = new Set<string>();
  const out: OcrBrandMatch[] = [];
  for (const m of matches) {
    const ingredient = m.matchedIngredient?.toLowerCase();
    if (brands.has(m.brand.key) || (ingredient && ingredients.has(ingredient))) continue;
    brands.add(m.brand.key);
    if (ingredient) ingredients.add(ingredient);
    out.push(m);
  }
  return out.slice(0, max);
}

/** Brands and ingredients that one block of OCR text may refer to, best first. */
export function extractBrandCandidatesFromText(
  ocrText: string,
  db: MedClashDb,
  maxMatches = 5
): OcrBrandMatch[] {
  const brands = searchBrandMatches(ocrText, db);
  const ingredients = matchIngredientsFromOcr(ocrText, db.listIngredientsWithTopBrands(), maxMatches);
  const exactBrand = (brands[0]?.score ?? 0) >= 0.94;
  return dedupe(
    exactBrand ? [...brands.filter((m) => m.score >= 0.72), ...ingredients] : [...ingredients, ...brands],
    maxMatches
  );
}
