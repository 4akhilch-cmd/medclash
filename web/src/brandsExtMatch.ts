// Strict exact/prefix matcher on name and strength for pasted lists, notes, and photo reading.
import { normaliseMatchText } from './brandsExt';
import type { BrandSummary } from './types';

const UNIT_WORDS = new Set(['mg', 'mcg', 'ug', 'µg', 'g', 'ml', 'iu']);
const STRENGTH_TOKEN_RE = /(\d+(?:\.\d+)?)\s*(mg|mcg|ug|µg|g|iu)?\b/gi;

export interface ExtPasteClassification {
  state: 'matched' | 'confirm' | 'not_found';
  matched?: BrandSummary;
  choices: BrandSummary[];
}

function toMgValue(rawNum: number, unit?: string): number {
  const u = (unit ?? 'mg').toLowerCase();
  if (u === 'g') return rawNum * 1000;
  if (u === 'mcg' || u === 'ug' || u === 'µg') return rawNum / 1000;
  return rawNum;
}

/** Extracts numeric strengths (converted to mg when units are given) from a query string. */
export function extractStrengths(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(STRENGTH_TOKEN_RE)) {
    const num = Number(m[1]);
    if (!Number.isFinite(num) || num <= 0) continue;
    out.push(toMgValue(num, m[2]));
  }
  return out.sort((a, b) => a - b);
}

/** Alpha-only name words (excluding standalone numbers and unit tokens). */
export function nameOnlyText(text: string): string {
  return normaliseMatchText(text)
    .split(' ')
    .filter((w) => w.length > 0 && !/^\d+(?:\.\d+)?$/.test(w) && !UNIT_WORDS.has(w))
    .join(' ');
}

function brandStrengths(brand: BrandSummary): number[] {
  const fromIngs = brand.ingredients
    .map((i) => i.mg)
    .filter((mg): mg is number => typeof mg === 'number' && Number.isFinite(mg) && mg > 0)
    .sort((a, b) => a - b);
  return fromIngs.length > 0 ? fromIngs : extractStrengths(brand.name);
}

function strengthsEqual(wanted: readonly number[], actual: readonly number[]): boolean {
  if (wanted.length === 0 || actual.length === 0) return false;
  if (wanted.length === actual.length) {
    return wanted.every((w, i) => Math.abs(w - actual[i]!) < 1e-4);
  }
  // Support single-number strength queries when a combo's main strength matches (only if exact subset fails -> mismatch).
  return false;
}

type NameFit = 'exact' | 'prefix' | 'none';

function checkNameFit(qName: string, bName: string): NameFit {
  if (!qName || !bName || qName.length < 3) return 'none';
  if (bName === qName) return 'exact';
  if (bName.startsWith(`${qName} `) || bName.startsWith(qName)) return 'prefix';
  return 'none';
}

interface ScoredExtCandidate {
  brand: BrandSummary;
  nameFit: 'exact' | 'prefix';
  fullExact: boolean;
  strengthFit: 'match' | 'mismatch' | 'unspecified';
}

function evaluateCandidate(
  queryNorm: string,
  qName: string,
  qStrengths: readonly number[],
  brand: BrandSummary
): ScoredExtCandidate | null {
  const bNorm = normaliseMatchText(brand.name);
  const bName = nameOnlyText(brand.name);
  const nameFit = checkNameFit(qName, bName);
  if (nameFit === 'none') return null;

  const fullExact =
    bNorm === queryNorm ||
    bNorm.replace(/\bmg\b/g, '').replace(/\s+/g, ' ').trim() ===
      queryNorm.replace(/\bmg\b/g, '').replace(/\s+/g, ' ').trim();

  if (qStrengths.length === 0) {
    return { brand, nameFit, fullExact, strengthFit: 'unspecified' };
  }
  const bStr = brandStrengths(brand);
  const nameStr = extractStrengths(brand.name);
  const matches = strengthsEqual(qStrengths, bStr) || strengthsEqual(qStrengths, nameStr);
  return { brand, nameFit, fullExact, strengthFit: matches ? 'match' : 'mismatch' };
}

/**
 * Classifies extended-index candidates for paste/note/photo matching:
 * - Only exact or prefix matches on name are kept (no fuzzy matching).
 * - Wrong strength or two different candidates -> 'confirm' (never pre-ticked).
 * - Stop lines are never pre-ticked.
 */
export function classifyExtCandidates(
  cleanedQuery: string,
  extCandidates: readonly BrandSummary[],
  isStopLine = false
): ExtPasteClassification {
  const queryNorm = normaliseMatchText(cleanedQuery);
  const qName = nameOnlyText(cleanedQuery);
  const qStrengths = extractStrengths(cleanedQuery);
  if (!qName || qName.length < 3) return { state: 'not_found', choices: [] };

  const evaluated = extCandidates
    .map((b) => evaluateCandidate(queryNorm, qName, qStrengths, b))
    .filter((x): x is ScoredExtCandidate => x !== null);

  if (evaluated.length === 0) return { state: 'not_found', choices: [] };

  const matchedStrength = evaluated.filter((e) => e.strengthFit === 'match');
  const ordered = [
    ...matchedStrength.filter((e) => e.fullExact),
    ...matchedStrength.filter((e) => !e.fullExact && e.nameFit === 'exact'),
    ...matchedStrength.filter((e) => !e.fullExact && e.nameFit === 'prefix'),
    ...evaluated.filter((e) => e.strengthFit !== 'match'),
  ];
  const uniqueChoices = [...new Map(ordered.map((e) => [e.brand.key, e.brand])).values()].slice(0, 3);

  if (isStopLine) return { state: 'confirm', choices: uniqueChoices };

  if (qStrengths.length > 0) {
    // Query gave a strength: wrong strength -> confirm; 2+ matching candidates -> confirm unless exactly 1 exact full match.
    if (matchedStrength.length === 1) {
      const only = matchedStrength[0]!.brand;
      return { state: 'matched', matched: only, choices: [only] };
    }
    const exactFull = matchedStrength.filter((e) => e.fullExact);
    if (exactFull.length === 1) {
      const only = exactFull[0]!.brand;
      return { state: 'matched', matched: only, choices: [only] };
    }
    return { state: 'confirm', choices: uniqueChoices };
  }

  // Query gave no strength: only pre-tick when there is a single exact-name product and no other candidate.
  if (evaluated.length === 1 && evaluated[0]!.nameFit === 'exact') {
    const only = evaluated[0]!.brand;
    return { state: 'matched', matched: only, choices: [only] };
  }
  return { state: 'confirm', choices: uniqueChoices };
}
