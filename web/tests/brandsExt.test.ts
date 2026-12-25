import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearExtShardCache,
  loadExtShard,
  mergeCuratedAndExt,
  searchExtAndMerge,
  shardForExtKey,
  shardForQuery,
  type ExtBrandRecord,
  type ExtFetcher,
  type ExtShardPayload,
} from '../src/brandsExt';
import { bootNodeDb } from '../src/db';
import type { BrandSummary } from '../src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(
  path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm')
);

const curated = (key: string, name: string, ...ingredients: [string, number | null][]): BrandSummary => ({
  key,
  name,
  manufacturer: 'Curated',
  form: 'Tablet',
  source: 'curated',
  ingredients: ingredients.map(([n, mg]) => ({ name: n, mg })),
});

const extRow = (
  key: string,
  name: string,
  ingredients: [string, number | null][],
  country: 'us' | 'in' = 'us',
  sourceId = '0000-1111'
): ExtBrandRecord => ({
  key,
  name,
  form: 'Tablet',
  ingredients: ingredients.map(([k, mg]) => ({ key: k, mg })),
  sourceId,
  country,
});

function mockFetcher(payloads: Record<string, ExtShardPayload | number>) {
  return vi.fn<ExtFetcher>(async (url) => {
    const val = payloads[url];
    if (typeof val === 'number') return { ok: false, status: val, json: async () => ({}) };
    if (!val) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => val };
  });
}

beforeEach(() => clearExtShardCache());

describe('brandsExt shard routing, caching, and privacy', () => {
  it('routes a-z to first letter and non-letters to 0', () => {
    expect(shardForQuery('Motrin 200')).toBe('m');
    expect(shardForQuery('  Advil')).toBe('a');
    expect(shardForQuery('5-HTP 50')).toBe('0');
    expect(shardForQuery('')).toBeNull();
    expect(shardForExtKey('xmotrin200')).toBe('m');
    expect(shardForExtKey('x5htp50-2')).toBe('0');
    expect(shardForExtKey('dolo650')).toBeNull();
  });

  it('fetches only one first-letter shard, caches it per country, and retries after errors', async () => {
    const fetcher = mockFetcher({
      '/brands-ext/us/z.json': { v: 1, rows: [['xzylopain500', 'Zylopain 500', 'Tablet', [['paracetamol', 500]], '1234-56']] },
      '/brands-ext/in/z.json': { v: 1, rows: [['xzylomol650', 'Zylomol 650', 'Tablet', [['paracetamol', 650]], '']] },
      '/brands-ext/us/q.json': 503,
    });

    const first = await searchExtAndMerge('us', 'Zylopain 500', [], { fetcher });
    const second = await searchExtAndMerge('us', 'Zylopain', [], { fetcher });
    expect(first.map((b) => b.key)).toEqual(['xzylopain500']);
    expect(second.map((b) => b.key)).toEqual(['xzylopain500']);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('/brands-ext/us/z.json');

    const ind = await searchExtAndMerge('in', 'Zylomol', [], { fetcher });
    expect(ind.map((b) => b.key)).toEqual(['xzylomol650']);
    expect(fetcher).toHaveBeenCalledTimes(2);

    const fail1 = await loadExtShard('us', 'q', fetcher);
    const fail2 = await loadExtShard('us', 'q', fetcher);
    expect(fail1.ok).toBe(false);
    expect(fail2.ok).toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
});

describe('brandsExt ranking, curated priority, deduplication, and no fuzzy matching', () => {
  const rows: ExtBrandRecord[] = [
    extRow('xmotrinextrapm', 'Motrin Extra PM', [['ibuprofen', 200], ['diphenhydramine', 25]]),
    extRow('xmotrin200', 'Motrin 200', [['ibuprofen', 200]]),
    extRow('xmotrin200pm', 'Motrin 200 PM', [['ibuprofen', 200], ['diphenhydramine', 25]]),
    extRow('xmotrin400', 'Motrin 400', [['ibuprofen', 400]]),
    extRow('xmotrincold', 'Motrin Cold', [['ibuprofen', 200], ['phenylephrine', 10]]),
    extRow('xmotrinjr100', 'Motrin Jr 100', [['ibuprofen', 100]]),
    extRow('xmotrinpm', 'Motrin PM', [['ibuprofen', 200], ['diphenhydramine', 25]]),
    extRow('xmotrinplus', 'Motrin Plus', [['ibuprofen', 200], ['paracetamol', 325]]),
    extRow('xmotrinsr', 'Motrin SR', [['ibuprofen', 600]]),
    extRow('xmotrinx', 'Motrin X', [['ibuprofen', 800]]),
  ];

  it('orders exact -> prefix -> every-word, caps at 8, and never fuzzy matches typos', () => {
    const hits = mergeCuratedAndExt('Motrin PM', [], rows);
    expect(hits[0]?.key).toBe('xmotrinpm');
    expect(hits.some((h) => h.key === 'xmotrinextrapm')).toBe(true);
    expect(hits.some((h) => h.key === 'xmotrin200pm')).toBe(true);

    const capped = mergeCuratedAndExt('Motrin', [], rows);
    expect(capped).toHaveLength(8);

    // Typo must return 0 ext matches (no fuzzy matching in brandsExt).
    expect(mergeCuratedAndExt('Motrn', [], rows)).toEqual([]);
  });

  it('keeps curated results first and hides ext rows with the same ingredients and strength', () => {
    const cur = [
      curated('advil200', 'Advil 200', ['Ibuprofen', 200]),
      curated('tylenol500', 'Tylenol 500', ['Acetaminophen', 500]),
    ];
    const ext = [
      extRow('xadvil200generic', 'Advil 200 Generic', [['ibuprofen', 200]]),
      extRow('xadvil400generic', 'Advil 400 Generic', [['ibuprofen', 400]]),
      extRow('xtylenol500alt', 'Tylenol 500 Alt', [['paracetamol', 500]]),
    ];

    const mergedAdvil = mergeCuratedAndExt('Advil', cur, ext);
    expect(mergedAdvil.map((b) => b.key)).toEqual(['advil200', 'tylenol500', 'xadvil400generic']);

    const mergedTylenol = mergeCuratedAndExt('Tylenol', cur, ext);
    expect(mergedTylenol.some((b) => b.key === 'xtylenol500alt')).toBe(false);
  });
});

describe('MedClashDb.addExtBrand materialization and atomicity', () => {
  it('creates Brand + CONTAINS with curated properties so clash, total, day plan, map, and person work', () => {
    const db = bootNodeDb(wasmBytes, undefined, 'us');
    const rec = extRow('xzylopain500', 'Zylopain 500', [['paracetamol', 500]], 'us', '0045-0500');

    const added = db.addExtBrand(rec);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.brand.key).toBe('xzylopain500');
    expect(added.brand.extSource).toBe('us');
    expect(added.brand.sourceId).toBe('0045-0500');
    expect(added.brand.ingredients[0]?.mg).toBe(500);

    // Idempotent second call.
    expect(db.addExtBrand(rec).ok).toBe(true);

    // Existing duplicate-ingredient clash query works unchanged.
    const check = db.checkCabinet(['tylenolextrastrength500', 'xzylopain500'], []);
    expect(check.clashes.some((c) => c.type === 'duplicate_ingredient' && c.brandKeys.includes('xzylopain500'))).toBe(true);

    // Day plan (timetable) includes the new brand.
    const tt = db.buildDailyTimetable('Custom', ['tylenolextrastrength500', 'xzylopain500']);
    const placed = Object.values(tt.slots).flat().map((p) => p.brandKey);
    expect(placed).toContain('xzylopain500');

    // Map subgraph includes the brand and its ingredient.
    const sub = db.getCabinetSubgraph(['xzylopain500'], []);
    expect(sub.nodes.some((n) => n.label === 'Brand' && n.name === 'Zylopain 500')).toBe(true);
    expect(sub.edges.some((e) => e.rel === 'CONTAINS')).toBe(true);

    // Household TAKES works for the materialized brand.
    const recTakes = db.recordPersonTakes('Mom', 'xzylopain500', '1 tablet twice daily');
    expect(recTakes.brandKey).toBe('xzylopain500');
  });

  it('refuses a row with any missing ingredient and never half-adds Brand or CONTAINS', () => {
    const db = bootNodeDb(wasmBytes, undefined, 'in');
    const bad = extRow(
      'xhalfmed500',
      'Halfmed 500',
      [
        ['paracetamol', 500],
        ['nonexistent_magic_herb', 100],
      ],
      'in',
      ''
    );

    const res = db.addExtBrand(bad);
    expect(res).toEqual({ ok: false, missingIngredients: ['nonexistent_magic_herb'] });
    expect(db.hasBrandKey('xhalfmed500')).toBe(false);
    const edges = db.run('MATCH (b:Brand {key: $key})-[c:CONTAINS]->() RETURN count(c) AS n', { key: 'xhalfmed500' });
    expect(edges.rows[0]?.n).toBe(0);
  });
});
