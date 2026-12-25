// On-demand loader, cache, and exact/prefix/every-word matcher for the wider brand index shards.
import { normaliseQuery } from './nameNormalise';
import type { BrandSummary, CountryCode } from './types';

export type ExtIngredientTuple = readonly [ingredientKey: string, mg: number | null];
export type ExtBrandTuple = readonly [string, string, string, readonly ExtIngredientTuple[], string];
export interface ExtShardPayload { v: number; rows: readonly ExtBrandTuple[]; }
export interface ExtBrandRecord {
  key: string;
  name: string;
  form: string;
  ingredients: { key: string; mg: number | null }[];
  sourceId: string;
  country: CountryCode;
}
export type ShardLoadResult = { ok: true; rows: ExtBrandRecord[] } | { ok: false; status?: number; error: string };
export interface FailedExtBrand { key: string; label: string; reason: 'shard_fetch_failed' | 'not_found' | 'missing_ingredient'; }
export interface EnsureExtBrandsResult { brands: BrandSummary[]; failed: FailedExtBrand[]; }
export type ExtFetcher = (input: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

const US_SOURCE_PREFIX = 'openFDA NDC directory';
const IN_SOURCE_VALUE = 'Indian Medicine Dataset (public list)';
const EXT_KEY_RE = /^x([a-z0-9])[a-z0-9]*(?:-\d+)?$/;
const shardCache = new Map<string, ExtBrandRecord[]>();
const inFlight = new Map<string, Promise<ShardLoadResult>>();

export function clearExtShardCache(): void {
  shardCache.clear();
  inFlight.clear();
}

export function extBrandSourceValue(country: CountryCode, sourceId: string): string {
  if (country === 'in') return IN_SOURCE_VALUE;
  return sourceId ? `${US_SOURCE_PREFIX} (${sourceId})` : US_SOURCE_PREFIX;
}

export function extSourceFromBrandSource(source: string): CountryCode | undefined {
  if (source.startsWith(US_SOURCE_PREFIX)) return 'us';
  return source === IN_SOURCE_VALUE ? 'in' : undefined;
}

export function extSourceIdFromBrandSource(source: string): string | undefined {
  return /^openFDA NDC directory \(([^)]+)\)$/.exec(source)?.[1];
}

export const isExtKeyFormat = (key: string): boolean => EXT_KEY_RE.test(key);

/** First character of lower-cased trimmed query if a-z, else '0'; null when empty. */
export function shardForQuery(query: string): string | null {
  const norm = normaliseQuery(query).trim().toLowerCase();
  if (!norm) return null;
  const ch = norm[0]!;
  return ch >= 'a' && ch <= 'z' ? ch : '0';
}

/** Shard letter for an extended `x...` key (second char is first alnum of lower-cased name). */
export function shardForExtKey(key: string): string | null {
  const m = EXT_KEY_RE.exec(key);
  if (!m) return null;
  const ch = m[1]!;
  return ch >= 'a' && ch <= 'z' ? ch : '0';
}

function parseIngredientTuple(item: unknown): { key: string; mg: number | null } | null {
  if (!Array.isArray(item) || item.length < 2 || typeof item[0] !== 'string' || !item[0]) return null;
  const mg = item[1];
  if (mg !== null && (typeof mg !== 'number' || !Number.isFinite(mg))) return null;
  return { key: item[0], mg };
}

function parseRow(raw: unknown, country: CountryCode): ExtBrandRecord | null {
  if (!Array.isArray(raw) || raw.length < 5) return null;
  const [key, name, form, rawIngs, sourceId] = raw;
  const okMeta =
    typeof key === 'string' && isExtKeyFormat(key) && typeof name === 'string' &&
    name.trim().length > 0 && typeof form === 'string' && typeof sourceId === 'string';
  if (!okMeta || !Array.isArray(rawIngs) || rawIngs.length === 0) return null;
  const ingredients: { key: string; mg: number | null }[] = [];
  for (const item of rawIngs) {
    const parsed = parseIngredientTuple(item);
    if (!parsed) return null;
    ingredients.push(parsed);
  }
  return { key, name, form: form || 'Tablet', ingredients, sourceId, country };
}

function parseShardPayload(data: unknown, country: CountryCode): ExtBrandRecord[] | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as { v?: unknown; rows?: unknown };
  if (obj.v !== 1 || !Array.isArray(obj.rows)) return null;
  return obj.rows.map((r) => parseRow(r, country)).filter((r): r is ExtBrandRecord => r !== null);
}

/** Loads one shard on demand (`/brands-ext/<country>/<shard>.json`), caching successful loads. */
export async function loadExtShard(
  country: CountryCode,
  shard: string,
  fetcher?: ExtFetcher
): Promise<ShardLoadResult> {
  const cacheKey = `${country}/${shard}`;
  const cached = shardCache.get(cacheKey);
  if (cached) return { ok: true, rows: cached };
  const running = inFlight.get(cacheKey);
  if (running) return running;

  const doFetch: ExtFetcher = fetcher ?? ((url) => fetch(url));
  const promise = (async (): Promise<ShardLoadResult> => {
    try {
      const res = await doFetch(`/brands-ext/${country}/${shard}.json`);
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      const parsed = parseShardPayload(await res.json(), country);
      if (!parsed) return { ok: false, error: 'Invalid shard format' };
      shardCache.set(cacheKey, parsed);
      return { ok: true, rows: parsed };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, promise);
  return promise;
}

export function toExtBrandSummary(
  row: ExtBrandRecord,
  ingredientNames?: ReadonlyMap<string, string>
): BrandSummary {
  return {
    key: row.key,
    name: row.name,
    manufacturer: '',
    form: row.form,
    source: extBrandSourceValue(row.country, row.sourceId),
    ingredients: row.ingredients.map((i) => ({
      name: ingredientNames?.get(i.key) ?? (i.key ? i.key[0]!.toUpperCase() + i.key.slice(1) : i.key),
      mg: i.mg,
    })),
    popular: 0,
    extSource: row.country,
    sourceId: row.sourceId || undefined,
  };
}

function canonicalIngredientKey(nameOrKey: string): string {
  const cleaned = nameOrKey.toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '');
  return cleaned === 'acetaminophen' ? 'paracetamol' : cleaned;
}

function formatMgKey(mg: number | null): string {
  return mg === null || !Number.isFinite(mg) ? 'null' : String(Math.round(mg * 10000) / 10000);
}

/** Order-independent signature of ingredients + strengths for deduplicating against curated hits. */
export function ingredientStrengthSig(ingredients: readonly { name?: string; key?: string; mg: number | null }[]): string {
  return ingredients.map((i) => `${canonicalIngredientKey(i.key ?? i.name ?? '')}:${formatMgKey(i.mg)}`).sort().join('|');
}

export function normaliseMatchText(text: string): string {
  return normaliseQuery(text.replace(/&/g, ' and '))
    .toLowerCase()
    .replace(/(\d)\s*mg\b/g, '$1')
    .replace(/(\d)(mcg|ug|µg|ml|g|iu)\b/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function matchRank(qNorm: string, qWords: readonly string[], rowName: string): number {
  const nNorm = normaliseMatchText(rowName);
  if (!nNorm) return -1;
  if (nNorm === qNorm) return 0;
  if (nNorm.startsWith(qNorm)) return 1;
  const nWords = nNorm.split(' ');
  const everyWord = qWords.every((qw, idx) => {
    const isLastAlpha = idx === qWords.length - 1 && qw.length >= 2 && !/^\d+$/.test(qw);
    return nWords.some((nw) => nw === qw || (isLastAlpha && nw.startsWith(qw)));
  });
  return everyWord ? 2 : -1;
}

/**
 * Matches typed query against one shard (exact -> prefix -> every-word, NO fuzzy),
 * hides rows with the same ingredients + strength as a curated hit, keeps curated first, max `limit` (8).
 */
export function mergeCuratedAndExt(
  query: string,
  curated: readonly BrandSummary[],
  shardRows: readonly ExtBrandRecord[],
  options: { limit?: number; ingredientNames?: ReadonlyMap<string, string> } = {}
): BrandSummary[] {
  const limit = options.limit ?? 8;
  const qNorm = normaliseMatchText(query);
  const curatedTrimmed = curated.slice(0, limit);
  if (!qNorm || curatedTrimmed.length >= limit) return [...curatedTrimmed];

  const qWords = qNorm.split(' ').filter(Boolean);
  const curatedKeys = new Set(curatedTrimmed.map((b) => b.key));
  const curatedSigs = new Set(curatedTrimmed.map((b) => ingredientStrengthSig(b.ingredients)));
  const scored: { row: ExtBrandRecord; rank: number }[] = [];
  for (const row of shardRows) {
    if (curatedKeys.has(row.key)) continue;
    const rank = matchRank(qNorm, qWords, row.name);
    if (rank < 0 || curatedSigs.has(ingredientStrengthSig(row.ingredients))) continue;
    scored.push({ row, rank });
  }
  scored.sort((a, b) => a.rank - b.rank || a.row.name.length - b.row.name.length || a.row.name.localeCompare(b.row.name));
  const extHits = scored.slice(0, limit - curatedTrimmed.length).map((s) => toExtBrandSummary(s.row, options.ingredientNames));
  return [...curatedTrimmed, ...extHits];
}

/** Convenience: loads the single first-letter shard for `query` and merges with `curated`. */
export async function searchExtAndMerge(
  country: CountryCode,
  query: string,
  curated: readonly BrandSummary[],
  options: { limit?: number; ingredientNames?: ReadonlyMap<string, string>; fetcher?: ExtFetcher } = {}
): Promise<BrandSummary[]> {
  const shard = shardForQuery(query);
  if (!shard) return curated.slice(0, options.limit ?? 8);
  const loaded = await loadExtShard(country, shard, options.fetcher);
  return loaded.ok ? mergeCuratedAndExt(query, curated, loaded.rows, options) : curated.slice(0, options.limit ?? 8);
}
