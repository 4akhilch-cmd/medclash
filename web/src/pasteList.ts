// On-device parser and matcher for pasting a list of medicines from a discharge note or message.
import { normaliseQuery } from './nameNormalise';
import { alphaOnly, trigramOverlap } from './ocrText';
import { normalizeBrandKey } from './trigram';
import type { BrandSummary } from './types';

export type PasteLineState = 'matched' | 'confirm' | 'not_found';

export interface PasteLineResult {
  id: string;
  raw: string;
  cleaned: string;
  state: PasteLineState;
  matched?: BrandSummary;
  choices: BrandSummary[];
}

const MAX_LINES = 200;
const LEADING_BULLET_RE = /^\s*(?:\d+[.)]\s*|[-*•·–—]+\s*)+/;
const LEADING_FORM_RE = /^(?:tab(?:let)?s?|cap(?:sule)?s?|syp|syrup|inj(?:ection)?|drop(?:s)?|rx|t|c)\.?\s+/i;
const LEADING_VERB_RE = /^(?:please\s+)?(?:start(?:ed)?|begin|continue|keep|take|taking)\s+(?:taking\s+)?/i;
/** A line that says not to take something is never ticked for the person. */
const STOP_LINE_RE = /\b(?:stop(?:ped)?|hold|avoid|discontinued?|do not|don't|allerg(?:y|ic|ies))\b/i;
const TRAILING_DOSE_RE =
  /\s+(?:\d-\d-\d(?:-\d)?|od|bd|tds|qid|hs|sos|prn|stat|once\s+daily|twice\s+daily|thrice\s+daily|daily|after\s+\w+|before\s+\w+|with\s+\w+|at\s+bedtime|for\s+\d+\s+\w+).*$/i;

/** Splits pasted text by newlines, commas, semicolons, or pipes, dropping blanks. */
export function splitPastedLines(rawText: string): string[] {
  return rawText
    .split(/[\r\n,;|]+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s))
    .slice(0, MAX_LINES);
}

/** Strips bullets, leading form labels ("Tab."), and trailing schedule tails ("1-0-1", "BD"). */
export function cleanPastedEntry(raw: string): string {
  let s = raw.trim();
  s = s.replace(LEADING_BULLET_RE, '');
  s = s.replace(LEADING_VERB_RE, '');
  s = s.replace(LEADING_FORM_RE, '');
  s = s.replace(/\s*\([^)]*\)/g, ' ');
  s = s.replace(TRAILING_DOSE_RE, '');
  s = s.replace(/(\d)\s*(?:mg|mcg|ml)\b/gi, '$1');
  return s.replace(/\s+/g, ' ').trim();
}

function firstWordAlpha(text: string): string {
  const first = text.trim().split(/\s+/)[0] ?? '';
  return alphaOnly(first);
}

function isCredibleCandidate(queryNorm: string, brand: BrandSummary): boolean {
  const qKey = normalizeBrandKey(queryNorm);
  const bKey = brand.key;
  const qAlpha = alphaOnly(queryNorm);
  const bAlpha = alphaOnly(brand.name);
  if (qKey.length < 3 || qAlpha.length < 3) return false;
  if (bKey.startsWith(qKey) || qKey.startsWith(bKey)) return true;

  const qFirst = firstWordAlpha(queryNorm);
  const bFirst = firstWordAlpha(brand.name);
  if (qFirst.length >= 4 && bFirst.length >= 4 && (bFirst === qFirst || bFirst.startsWith(qFirst))) {
    return true;
  }

  if (qAlpha.length >= 4 && bAlpha.length >= 4) {
    const overlap = trigramOverlap(qAlpha, bAlpha);
    const vecScore = brand.score ?? 0.5;
    if (overlap >= 0.48 && vecScore >= 0.45) return true;
    if (overlap >= 0.62) return true;
  }
  return false;
}

export type BrandSearchFn = (query: string, limit?: number) => Promise<BrandSummary[]> | BrandSummary[];

/** Matches each pasted line locally into matched (exact), confirm (choices), or not_found (never dropped). */
export async function matchPastedList(
  rawText: string,
  searchBrands: BrandSearchFn,
  allBrands: BrandSummary[]
): Promise<PasteLineResult[]> {
  const lines = splitPastedLines(rawText);
  if (lines.length === 0) return [];

  const exactByKey = new Map<string, BrandSummary>();
  for (const b of allBrands) {
    exactByKey.set(b.key, b);
    exactByKey.set(normalizeBrandKey(b.name), b);
  }

  const results: PasteLineResult[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!;
    const cleaned = cleanPastedEntry(raw) || raw;
    const norm = normaliseQuery(cleaned);
    const key = normalizeBrandKey(norm);

    const exact = key.length >= 2 ? exactByKey.get(key) : undefined;
    if (exact) {
      results.push({ id: `paste-${i}`, raw, cleaned, state: STOP_LINE_RE.test(raw) ? 'confirm' : 'matched', matched: exact, choices: [exact] });
      continue;
    }

    const found = norm.length >= 2 ? await searchBrands(norm, 6) : [];
    const seen = new Set<string>();
    const choices: BrandSummary[] = [];
    for (const candidate of found) {
      if (seen.has(candidate.key) || !isCredibleCandidate(norm, candidate)) continue;
      seen.add(candidate.key);
      choices.push(candidate);
      if (choices.length >= 3) break;
    }

    if (choices.length > 0) {
      results.push({ id: `paste-${i}`, raw, cleaned, state: 'confirm', choices });
    } else {
      results.push({ id: `paste-${i}`, raw, cleaned, state: 'not_found', choices: [] });
    }
  }
  return results;
}

/** Initial selection map: only exact matches start checked; confirm and not_found require explicit user choice. */
export function initialPastePicks(
  lines: PasteLineResult[],
  selectedKeys: string[]
): Record<string, BrandSummary | null> {
  const out: Record<string, BrandSummary | null> = {};
  for (const line of lines) {
    out[line.id] =
      line.state === 'matched' && line.matched && !selectedKeys.includes(line.matched.key)
        ? line.matched
        : null;
  }
  return out;
}

/** Deduplicated brands ready to add from the user's current selections. */
export function collectPasteAdditions(
  pickedById: Record<string, BrandSummary | null>,
  selectedKeys: string[]
): BrandSummary[] {
  const seen = new Set<string>();
  const out: BrandSummary[] = [];
  for (const b of Object.values(pickedById)) {
    if (!b || selectedKeys.includes(b.key) || seen.has(b.key)) continue;
    seen.add(b.key);
    out.push(b);
  }
  return out;
}
