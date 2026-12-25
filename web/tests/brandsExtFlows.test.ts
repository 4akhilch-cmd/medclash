import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PhotoMedicine } from '../api/_lib/photo';
import { clearExtShardCache, type ExtFetcher, type ExtShardPayload } from '../src/brandsExt';
import { CheckStatusCard } from '../src/components/CheckStatusCard';
import { DoctorSheetDocument } from '../src/components/DoctorSheetDocument';
import { ScopeNotes } from '../src/components/ScopeNotes';
import { bootNodeDb } from '../src/db';
import { buildWhatsAppSummary } from '../src/doctorSheet';
import { hydrateExtKeys, searchExtOnly } from '../src/extHydrate';
import { BRANDS_EXT_STRINGS, extSourceLabel } from '../src/i18n/brandsExt';
import { matchNote } from '../src/noteAi';
import { initialPastePicks, matchPastedList } from '../src/pasteList';
import { matchPhotoNames } from '../src/photoAi';
import { encodeCabinetHash, extractRawCabinetBrandKeys, parseCabinetHash } from '../src/shareHash';
import type { BrandSummary } from '../src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(
  path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm')
);

const US_Z_SHARD: ExtShardPayload = {
  v: 1,
  rows: [
    ['xzylopain200', 'Zylopain 200', 'Tablet', [['ibuprofen', 200]], '0000-0200'],
    ['xzylopain500', 'Zylopain 500', 'Tablet', [['paracetamol', 500]], '0000-0500'],
    ['xzylodual500', 'Zylodual 500', 'Tablet', [['paracetamol', 500]], '0000-0501'],
    ['xzylodual500-2', 'Zylodual 500', 'Tablet', [['paracetamol', 500], ['caffeine', 65]], '0000-0502'],
  ],
};

const IN_Z_SHARD: ExtShardPayload = {
  v: 1,
  rows: [['xzylomol650', 'Zylomol 650', 'Tablet', [['paracetamol', 650]], '']],
};

function makeFetcher(map: Record<string, ExtShardPayload | number>) {
  return vi.fn<ExtFetcher>(async (url) => {
    const val = map[url];
    if (typeof val === 'number') return { ok: false, status: val, json: async () => ({}) };
    if (!val) return { ok: false, status: 404, json: async () => ({}) };
    return { ok: true, status: 200, json: async () => val };
  });
}

beforeEach(() => clearExtShardCache());

describe('Reload, #cabinet= links, partial failure safety, and country switch', () => {
  it('hydrates x... keys from a shared #cabinet= link before the first check runs', async () => {
    const db = bootNodeDb(wasmBytes, undefined, 'us');
    const fetcher = makeFetcher({ '/brands-ext/us/z.json': US_Z_SHARD });
    const hash = encodeCabinetHash(['tylenolextrastrength500', 'xzylopain500'], [], 'us');

    const raw = extractRawCabinetBrandKeys(hash);
    expect(raw).toEqual(['tylenolextrastrength500', 'xzylopain500']);

    const hyd = await hydrateExtKeys(db, 'us', raw, fetcher);
    expect(hyd.failed).toEqual([]);
    expect(hyd.brands.map((b) => b.key)).toEqual(['xzylopain500']);

    const parsed = parseCabinetHash(hash, db.getAllBrands().map((b) => b.key), db.listFoods().map((f) => f.key));
    expect(parsed?.brandKeys).toEqual(['tylenolextrastrength500', 'xzylopain500']);

    const check = db.checkCabinet(parsed!.brandKeys, []);
    expect(check.clashes.some((c) => c.type === 'duplicate_ingredient')).toBe(true);
  });

  it('reports which medicine failed when a shard cannot be fetched and never shows no-clash', async () => {
    const db = bootNodeDb(wasmBytes, undefined, 'us');
    const fetcher = makeFetcher({ '/brands-ext/us/q.json': 500 });

    const hyd = await hydrateExtKeys(db, 'us', ['tylenolextrastrength500', 'xqbroken500'], fetcher);
    expect(hyd.failed).toEqual([{ key: 'xqbroken500', label: 'xqbroken500', reason: 'shard_fetch_failed' }]);

    for (const lang of ['en', 'hi', 'te'] as const) {
      const html = renderToStaticMarkup(createElement(CheckStatusCard, { lang, failed: true, failedBrands: hyd.failed }));
      expect(html).toContain('xqbroken500');
      expect(html.toLowerCase()).not.toContain('no clash');
      expect(html.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });

  it('keeps country shards isolated across a country switch', async () => {
    const fetcher = makeFetcher({
      '/brands-ext/us/z.json': US_Z_SHARD,
      '/brands-ext/in/z.json': IN_Z_SHARD,
    });
    const usDb = bootNodeDb(wasmBytes, undefined, 'us');
    const inDb = bootNodeDb(wasmBytes, undefined, 'in');

    const usHyd = await hydrateExtKeys(usDb, 'us', ['xzylomol650'], fetcher);
    expect(usHyd.failed.map((f) => f.key)).toEqual(['xzylomol650']);

    const inHyd = await hydrateExtKeys(inDb, 'in', ['xzylomol650'], fetcher);
    expect(inHyd.failed).toEqual([]);
    expect(inHyd.brands[0]?.extSource).toBe('in');
  });
});

describe('Paste list, note reading, and photo reading with extended source', () => {
  const usDb = bootNodeDb(wasmBytes, undefined, 'us');
  const allBrands = usDb.getAllBrands();
  const searchCurated = (q: string, n = 6) => usDb.searchBrands(q, n).results;
  const fetcher = makeFetcher({ '/brands-ext/us/z.json': US_Z_SHARD });
  const searchExt = (q: string, n = 8) => searchExtOnly(usDb, 'us', q, n, fetcher);

  it('matches exact name+strength, asks on wrong strength or two candidates, never fuzzy', async () => {
    const text = [
      'Tylenol Extra Strength 500', // curated exact wins
      'Zylopain 500 mg', // ext exact name + strength -> matched
      'Zylopain 400 mg', // wrong strength -> confirm, never pre-ticked
      'Zylodual 500', // two different products with same name -> confirm, never pre-ticked
      'Zylopain', // no strength & two products (200, 500) -> confirm, never pre-ticked
      'Stop Zylopain 500', // stop line -> confirm, never pre-ticked
      'Zylopn 500', // typo -> not_found (no fuzzy)
    ].join('\n');

    const lines = await matchPastedList(text, searchCurated, allBrands, searchExt);
    expect(lines.map((l) => l.state)).toEqual([
      'matched',
      'matched',
      'confirm',
      'confirm',
      'confirm',
      'confirm',
      'not_found',
    ]);
    expect(lines[0]?.matched?.key).toBe('tylenolextrastrength500');
    expect(lines[1]?.matched?.key).toBe('xzylopain500');
    expect(lines[2]?.choices.map((c) => c.key)).toContain('xzylopain500');
    expect(lines[3]?.choices).toHaveLength(2);
    expect(lines[4]?.choices.map((c) => c.key)).toEqual(
      expect.arrayContaining(['xzylopain200', 'xzylopain500'])
    );

    const picks = initialPastePicks(lines, []);
    expect(picks[lines[1]!.id]?.key).toBe('xzylopain500');
    expect(picks[lines[2]!.id]).toBeNull();
    expect(picks[lines[3]!.id]).toBeNull();
    expect(picks[lines[4]!.id]).toBeNull();
    expect(picks[lines[5]!.id]).toBeNull();
  });

  it('applies the same rules to note reading and photo reading', async () => {
    const noteRows = await matchNote(
      {
        model: 'test',
        rejected: 0,
        medicines: [
          { name: 'Zylopain', strength: '500 mg', perDay: 2, status: 'take', quote: 'Zylopain 500 mg' },
          { name: 'Zylopain', strength: '400 mg', perDay: 1, status: 'take', quote: 'Zylopain 400 mg' },
          { name: 'Zylopain', strength: '200 mg', perDay: 1, status: 'unsure', quote: 'Zylopain 200 mg' },
        ],
      },
      searchCurated,
      allBrands,
      searchExt
    );
    expect(noteRows.take.map((r) => r.state)).toEqual(['matched', 'confirm', 'confirm']);
    expect(noteRows.take[0]?.matched?.key).toBe('xzylopain500');

    const photos: PhotoMedicine[] = [
      { name: 'Zylopain', strength: '500 mg', ingredient: '', clear: true },
      { name: 'Zylopain', strength: '400 mg', ingredient: '', clear: true },
      { name: 'Zylopain', strength: '200 mg', ingredient: '', clear: false },
    ];
    const photoRows = await matchPhotoNames(photos, searchCurated, allBrands, searchExt);
    expect(photoRows.map((r) => r.state)).toEqual(['matched', 'confirm', 'confirm']);
    expect(photoRows[0]?.matched?.key).toBe('xzylopain500');
  });
});

describe('Labels in EN/HI/TE across doctor page and sources area', () => {
  const extBrand: BrandSummary = {
    key: 'xzylopain500',
    name: 'Zylopain 500',
    manufacturer: '',
    form: 'Tablet',
    source: 'openFDA NDC directory (0000-0500)',
    ingredients: [{ name: 'Acetaminophen', mg: 500 }],
    extSource: 'us',
    sourceId: '0000-0500',
  };

  it('has exact US and India labels in en, hi, and te and never says safe', () => {
    expect(extSourceLabel('us', 'en')).toBe('From the FDA product list');
    expect(extSourceLabel('in', 'en')).toBe('From a public Indian medicine list');
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = BRANDS_EXT_STRINGS[lang];
      expect(s.sourceLabel.us.length).toBeGreaterThan(4);
      expect(s.sourceLabel.in.length).toBeGreaterThan(4);
      const joined = `${s.sourceLabel.us} ${s.sourceLabel.in} ${s.loadFailedTitle} ${s.loadFailedBody('X')} ${s.refusedBrand('X')} ${s.sourcesNote}`;
      expect(joined.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });

  it('shows the quiet source label on the doctor sheet, WhatsApp export, and ScopeNotes', () => {
    const html = renderToStaticMarkup(
      createElement(DoctorSheetDocument, {
        personName: 'Custom',
        dateStr: '25 Dec 2026',
        brands: [extBrand],
        foods: [],
        clashes: [],
        swaps: [],
        lang: 'en',
        country: 'us',
      })
    );
    expect(html).toContain('Zylopain 500');
    expect(html).toContain('Acetaminophen 500 mg');
    expect(html).toContain('From the FDA product list');

    const wa = buildWhatsAppSummary({
      personName: 'Custom',
      dateStr: '25 Dec 2026',
      brands: [extBrand],
      foods: [],
      clashes: [],
      swaps: [],
      lang: 'en',
      country: 'us',
    });
    expect(wa).toContain('From the FDA product list');

    for (const lang of ['en', 'hi', 'te'] as const) {
      const scopeHtml = renderToStaticMarkup(createElement(ScopeNotes, { lang }));
      expect(scopeHtml).toContain(BRANDS_EXT_STRINGS[lang].sourcesNote);
    }
  });
});
