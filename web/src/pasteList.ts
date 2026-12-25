// On-device parser and matcher for pasting a list of medicines from a discharge note or message.
import { classifyExtCandidates, extractStrengths } from './brandsExtMatch';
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

/** Strips bullets, leading form labels ("Tab."), and trailing schedule tails while keeping units intact. */
function cleanEntryKeepUnits(raw: string): string {
  let s = raw.trim();
  s = s.replace(LEADING_BULLET_RE, '');
  s = s.replace(LEADING_VERB_RE, '');
  s = s.replace(LEADING_FORM_RE, '');
  s = s.replace(/\s*\([^)]*\)/g, ' ');
  s = s.replace(TRAILING_DOSE_RE, '');
  return s.replace(/\s+/g, ' ').trim();
}

/** Strips bullets, leading form labels ("Tab."), and trailing schedule tails while keeping strengths. */
export function cleanPastedEntry(raw: string): string {
  return cleanEntryKeepUnits(raw).replace(/(\d)\s*(?:mg|mcg|ml)\b/gi, '$1').replace(/\s+/g, ' ').trim();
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

function dedupeBrands(lists: readonly (readonly BrandSummary[])[], max: number): BrandSummary[] {
  const seen = new Set<string>();
  const out: BrandSummary[] = [];
  for (const list of lists) {
    for (const b of list) {
      if (seen.has(b.key)) continue;
      seen.add(b.key);
      out.push(b);
      if (out.length >= max) return out;
    }
  }
  return out;
}

async function matchOnePastedLine(
  id: string,
  raw: string,
  exactByKey: ReadonlyMap<string, BrandSummary>,
  searchBrands: BrandSearchFn,
  searchExt?: BrandSearchFn
): Promise<PasteLineResult> {
  const cleanedWithUnits = cleanEntryKeepUnits(raw) || raw;
  const cleaned = cleanPastedEntry(raw) || raw;
  const norm = normaliseQuery(cleaned);
  const key = normalizeBrandKey(norm);
  const isStop = STOP_LINE_RE.test(raw);

  const exact = key.length >= 2 ? exactByKey.get(key) : undefined;
  if (exact) {
    return { id, raw, cleaned, state: isStop ? 'confirm' : 'matched', matched: exact, choices: [exact] };
  }

  const found = norm.length >= 2 ? await searchBrands(norm, 6) : [];
  const curatedChoices = dedupeBrands(
    [found.filter((candidate) => isCredibleCandidate(norm, candidate))],
    3
  );

  if (searchExt && norm.length >= 2) {
    const extQuery = cleanedWithUnits
      .replace(/\b(?:stop(?:ped)?|hold|avoid|discontinued?)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const extRaw = extQuery.length >= 3 ? await searchExt(extQuery, 24) : [];
    const ext = classifyExtCandidates(extQuery, extRaw, isStop);
    const hasStrength = extractStrengths(extQuery).length > 0;
    if (ext.state === 'matched' && ext.matched && (curatedChoices.length === 0 || hasStrength)) {
      return { id, raw, cleaned, state: 'matched', matched: ext.matched, choices: [ext.matched] };
    }
    if (ext.choices.length > 0) {
      return { id, raw, cleaned, state: 'confirm', choices: dedupeBrands([curatedChoices, ext.choices], 4) };
    }
  }

  if (curatedChoices.length > 0) return { id, raw, cleaned, state: 'confirm', choices: curatedChoices };
  return { id, raw, cleaned, state: 'not_found', choices: [] };
}

/** Matches each pasted line locally into matched (exact), confirm (choices), or not_found (never dropped). */
export async function matchPastedList(
  rawText: string,
  searchBrands: BrandSearchFn,
  allBrands: BrandSummary[],
  searchExt?: BrandSearchFn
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
    results.push(await matchOnePastedLine(`paste-${i}`, lines[i]!, exactByKey, searchBrands, searchExt));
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
