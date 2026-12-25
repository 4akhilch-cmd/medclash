// Worker-side helpers connecting MedClashDb with on-demand extended brand shards.
import {
  isExtKeyFormat,
  loadExtShard,
  mergeCuratedAndExt,
  shardForExtKey,
  shardForQuery,
  toExtBrandSummary,
  type EnsureExtBrandsResult,
  type ExtBrandRecord,
  type ExtFetcher,
  type FailedExtBrand,
} from './brandsExt';
import { nameOnlyText } from './brandsExtMatch';
import type { MedClashDb } from './db';
import type { BrandSummary, CountryCode } from './types';

function groupKeysByShard(keys: readonly string[], db: MedClashDb): Map<string, string[]> {
  const byShard = new Map<string, string[]>();
  for (const key of new Set(keys.filter(Boolean))) {
    if (db.hasBrandKey(key) || !isExtKeyFormat(key)) continue;
    const shard = shardForExtKey(key);
    if (!shard) continue;
    const list = byShard.get(shard) ?? [];
    list.push(key);
    byShard.set(shard, list);
  }
  return byShard;
}

function materializeShardKeys(
  db: MedClashDb,
  shardKeys: readonly string[],
  rows: readonly ExtBrandRecord[],
  brands: BrandSummary[],
  failed: FailedExtBrand[]
): void {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  for (const key of shardKeys) {
    const row = byKey.get(key);
    if (!row) {
      failed.push({ key, label: key, reason: 'not_found' });
      continue;
    }
    const added = db.addExtBrand(row);
    if (added.ok) brands.push(added.brand);
    else failed.push({ key: row.key, label: row.name, reason: 'missing_ingredient' });
  }
}

/**
 * Loads required shards and creates missing `x...` Brand + CONTAINS edges in `db`.
 * Never silently drops a key: any fetch/lookup/ingredient failure is returned in `failed`.
 */
export async function hydrateExtKeys(
  db: MedClashDb,
  country: CountryCode,
  keys: readonly string[],
  fetcher?: ExtFetcher
): Promise<EnsureExtBrandsResult> {
  const byShard = groupKeysByShard(keys, db);
  const brands: BrandSummary[] = [];
  const failed: FailedExtBrand[] = [];

  for (const [shard, shardKeys] of byShard.entries()) {
    const loaded = await loadExtShard(country, shard, fetcher);
    if (!loaded.ok) {
      for (const key of shardKeys) failed.push({ key, label: key, reason: 'shard_fetch_failed' });
      continue;
    }
    materializeShardKeys(db, shardKeys, loaded.rows, brands, failed);
  }
  return { brands, failed };
}

/** Curated close hits first, then matching ext rows from the single first-letter shard (max `limit`). */
export async function searchCombinedBrands(
  db: MedClashDb,
  country: CountryCode,
  query: string,
  limit = 8,
  fetcher?: ExtFetcher
): Promise<BrandSummary[]> {
  const curated = db.findCloseBrands(query, limit).filter((b) => !b.extSource);
  const shard = shardForQuery(query);
  if (!shard) return curated.slice(0, limit);
  const loaded = await loadExtShard(country, shard, fetcher);
  if (!loaded.ok) return curated.slice(0, limit);
  return mergeCuratedAndExt(query, curated, loaded.rows, {
    limit,
    ingredientNames: db.getIngredientMap(),
  });
}

/** Loads the single first-letter shard and returns exact/prefix name matches (for paste/note/photo). */
export async function searchExtOnly(
  db: MedClashDb,
  country: CountryCode,
  query: string,
  limit = 24,
  fetcher?: ExtFetcher
): Promise<BrandSummary[]> {
  const shard = shardForQuery(query);
  const qName = nameOnlyText(query);
  if (!shard || qName.length < 3) return [];
  const loaded = await loadExtShard(country, shard, fetcher);
  if (!loaded.ok) return [];
  const names = db.getIngredientMap();
  const exact: BrandSummary[] = [];
  const prefix: BrandSummary[] = [];
  for (const row of loaded.rows) {
    const rName = nameOnlyText(row.name);
    if (rName === qName) exact.push(toExtBrandSummary(row, names));
    else if (rName.startsWith(qName)) prefix.push(toExtBrandSummary(row, names));
  }
  return [...exact, ...prefix].slice(0, limit);
}
