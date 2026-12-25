// Asks the second-opinion function and falls back to a recorded answer. The only network code for this feature.
import {
  parseErrorCode,
  parseOpinion,
  OPINION_LANGS,
  type OpinionErrorCode,
  type OpinionLang,
  type OpinionRequest,
  type SecondOpinion,
} from '../api/_lib/schema';
import { stripAiBrandHint } from './secondOpinionNames';

export type OpinionOutcome =
  | { kind: 'live'; opinion: SecondOpinion; lang: OpinionLang }
  | { kind: 'recorded'; opinion: SecondOpinion; lang: OpinionLang; recordedAt: string }
  | { kind: 'unavailable'; code: OpinionErrorCode };

export const OPINION_URL = '/api/second-opinion';
export const RECORDINGS_URL = '/second-opinions.json';
/** Slightly longer than the function's own limit, so its typed error normally arrives first. */
const CLIENT_TIMEOUT_MS = 38_000;

type Cabinet = Pick<OpinionRequest, 'country' | 'brands' | 'foods'>;
interface Deps {
  signal: AbortSignal;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}

/** Same country and same names in any order give the same signature. */
export function cabinetSignature({ country, brands, foods }: Cabinet): string {
  const list = (names: string[]) => names.map((n) => n.trim().toLowerCase()).sort();
  return JSON.stringify([country, list(brands), list(foods)]);
}

function cleanNameSignature({ country, brands, foods }: Cabinet): string {
  const brandList = brands.map((n) => stripAiBrandHint(n)).sort();
  const foodList = foods.map((n) => n.trim().toLowerCase()).sort();
  return JSON.stringify([country, brandList, foodList]);
}

interface Recording extends Cabinet {
  recorded_at: string;
  lang: OpinionLang;
  opinion: { model: string };
}

function isRecording(v: unknown): v is Recording {
  const r = (v ?? {}) as Partial<Recording>;
  const listed = Array.isArray(r.brands) && Array.isArray(r.foods);
  const labelled = typeof r.recorded_at === 'string' && OPINION_LANGS.some((lang) => lang === r.lang);
  return listed && labelled && typeof r.opinion?.model === 'string';
}

export function findRecording(json: unknown, cabinet: Cabinet): OpinionOutcome | null {
  const list = (json as { recordings?: unknown } | null)?.recordings;
  if (!Array.isArray(list)) return null;
  const valid = list.filter(isRecording);
  const wanted = cabinetSignature(cabinet);
  let hit = valid.find((r) => cabinetSignature(r) === wanted);
  if (!hit && cabinet.brands.some((b) => /\([^)]+\)\s*$/.test(b))) {
    const cleanWanted = cleanNameSignature(cabinet);
    hit = valid.find((r) => cleanNameSignature(r) === cleanWanted);
  }
  const opinion = hit ? parseOpinion(hit.opinion, hit.opinion.model) : null;
  return hit && opinion ? { kind: 'recorded', opinion, lang: hit.lang, recordedAt: hit.recorded_at } : null;
}

async function askLive(
  req: OpinionRequest,
  signal: AbortSignal,
  fetcher: typeof fetch,
  timeoutMs: number
): Promise<OpinionOutcome> {
  const res = await fetcher(OPINION_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(req),
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
  });
  const json = (await res.json()) as { model?: unknown };
  if (!res.ok) return { kind: 'unavailable', code: parseErrorCode(json) ?? 'busy' };
  const opinion = typeof json.model === 'string' ? parseOpinion(json, json.model) : null;
  return opinion ? { kind: 'live', opinion, lang: req.lang } : { kind: 'unavailable', code: 'busy' };
}

async function loadRecording(req: OpinionRequest, signal: AbortSignal, fetcher: typeof fetch): Promise<OpinionOutcome | null> {
  try {
    const res = await fetcher(RECORDINGS_URL, { signal });
    return res.ok ? findRecording(await res.json(), req) : null;
  } catch {
    return null;
  }
}

/** Live-only AI check without falling back to recorded answers. Never throws. */
export async function askLiveSecondOpinion(
  req: OpinionRequest,
  { signal, fetcher = fetch, timeoutMs = CLIENT_TIMEOUT_MS }: Deps
): Promise<OpinionOutcome> {
  try {
    return await askLive(req, signal, fetcher, timeoutMs);
  } catch {
    return { kind: 'unavailable', code: 'busy' };
  }
}

/** Never throws. The caller drops the result when it aborted the signal itself. */
export async function getSecondOpinion(
  req: OpinionRequest,
  deps: Deps
): Promise<OpinionOutcome> {
  const live = await askLiveSecondOpinion(req, deps);
  if (live.kind === 'live' || deps.signal.aborted) return live;
  return (await loadRecording(req, deps.signal, deps.fetcher ?? fetch)) ?? live;
}
