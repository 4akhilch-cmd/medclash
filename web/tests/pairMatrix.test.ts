import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { tagCoverage } from '../src/coverageQuery';
import { bootNodeDb, type MedClashDb } from '../src/db';
import { buildWhatsAppSummary } from '../src/doctorSheet';
import { COVERAGE_STRINGS } from '../src/i18n/coverage';
import { buildPairMatrix, uncheckedPairs } from '../src/pairMatrix';
import type { BrandSummary, ClashItem, CountryCode } from '../src/types';

const dir = path.dirname(fileURLToPath(import.meta.url));
const wasm = fs.readFileSync(path.resolve(dir, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));

const brand = (key: string, unknownIngredients: string[] | undefined = []): BrandSummary => ({
  key, name: key.toUpperCase(), manufacturer: '', form: '', source: '', ingredients: [], unknownIngredients,
});
const clash = (keys: string[], severity: 'major' | 'moderate', type: string): ClashItem =>
  ({ id: keys.join('-') + type, type, severity, brandKeys: keys }) as unknown as ClashItem;

describe('pair states', () => {
  const brands = [brand('a'), brand('b'), brand('c'), brand('d', ['Cetirizine'])];
  const m = buildPairMatrix(brands, [
    clash(['a', 'b'], 'moderate', 'same_class'),
    clash(['a', 'b'], 'major', 'direct_interaction'),
    clash(['a', 'c'], 'moderate', 'spacing'),
    clash(['c', 'd'], 'moderate', 'same_class'),
  ]);

  it('keeps the worst severity and every clash type', () => {
    expect(m.cells[0][1]).toMatchObject({ state: 'major', types: ['same_class', 'direct_interaction'] });
    expect(m.cells[0][2]).toMatchObject({ state: 'moderate' });
    expect(m.cells[1][0]).toBeNull();
  });

  it('separates "no clash" from "not enough data", and lets a found clash outrank a gap', () => {
    expect(m.cells[1][2]).toMatchObject({ state: 'none', unknown: [] });
    expect(m.cells[0][3]).toMatchObject({ state: 'limited', unknown: ['Cetirizine'] });
    expect(m.cells[2][3]).toMatchObject({ state: 'moderate' });
    expect(m.counts).toEqual({ total: 6, clash: 3, none: 1, limited: 2 });
  });

  it('treats a brand that was never looked up as a gap', () => {
    const looseEnd = { ...brand('x'), unknownIngredients: undefined };
    expect(buildPairMatrix([brand('a'), looseEnd], []).pairs[0]).toMatchObject({ state: 'limited', unknown: ['X'] });
  });

  it('treats a brand with no listed ingredients as a gap', () => {
    expect(tagCoverage([brand('a')], new Set())[0].unknownIngredients).toEqual(['A']);
  });

  it.each([
    [0, 0],
    [1, 0],
    [2, 1],
    [12, 66],
  ])('%i brands give %i pairs', (n, pairs) => {
    const list = Array.from({ length: n }, (_, i) => brand(`b${i}`));
    expect(buildPairMatrix(list, []).counts).toEqual({ total: pairs, clash: 0, none: pairs, limited: 0 });
  });
});

describe.each<[CountryCode, string, string, string]>([
  ['in', 'dolo650', 'cetzine', 'Cetirizine'],
  ['us', 'tylenolextrastrength500', 'claritin10', 'Loratadine'],
])('%s pack coverage', (country, known, unknown, gap) => {
  let db: MedClashDb;
  beforeAll(() => {
    db = bootNodeDb(wasm, undefined, country);
  });

  it('tags brands fetched by key, before and after the full list is cached', () => {
    const tags = () => new Map(db.getBrandsByKeys([known, unknown]).map((b) => [b.key, b.unknownIngredients]));
    for (let round = 0; round < 2; round++) {
      expect(tags().get(known)).toEqual([]);
      expect(tags().get(unknown)).toEqual([gap]);
      db.getAllBrands();
    }
  });

  it('has both covered and uncovered brands in real numbers', () => {
    const all = db.getAllBrands();
    const covered = all.filter((b) => b.unknownIngredients?.length === 0).length;
    expect(covered / all.length).toBeGreaterThan(0.5);
    expect(covered).toBeLessThan(all.length);
  });

  it('puts the unchecked pair on the doctor sheet text', () => {
    const brands = db.getBrandsByKeys([known, unknown]);
    const { clashes, swaps } = db.checkCabinet([known, unknown], []);
    expect(uncheckedPairs(brands, clashes)).toHaveLength(1);
    const text = buildWhatsAppSummary({
      personName: 'Test', dateStr: 'today', brands, foods: [], clashes, swaps, lang: 'en',
    });
    expect(text).toContain(COVERAGE_STRINGS.en.sheetHeading);
    expect(text).toContain(`No data for: ${gap}`);
  });
});

describe('coverage wording', () => {
  it.each(['en', 'hi', 'te'] as const)('%s never promises safety in a state or summary', (lang) => {
    const s = COVERAGE_STRINGS[lang];
    const line = s.summary({ total: 10, clash: 3, none: 6, limited: 1 });
    expect(line).toMatch(/10.*3.*6.*1/);
    expect([line, ...Object.values(s.state)].join(' ')).not.toMatch(/\bsafe\b|\bclear\b|सुरक्षित|సురక్షితం/i);
  });
});
