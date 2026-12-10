import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { trigramVector } from '../src/trigram';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('MedClash Relate WASM engine', () => {
  const wasmBytes = fs.readFileSync(wasmPath);
  const medDb = bootNodeDb(wasmBytes);

  it('loads graph nodes and relationships with timing', () => {
    expect(medDb.stats.nodes).toBeGreaterThan(20);
    expect(medDb.stats.relationships).toBeGreaterThan(20);
    expect(medDb.stats.brands).toBeGreaterThanOrEqual(20);
    expect(medDb.stats.loadMs).toBeGreaterThanOrEqual(0);
  });

  it('produces L2-normalised 64-dim trigram vectors and finds Indian brands via vector SEARCH', () => {
    const v = trigramVector('Dolo 650');
    expect(v).toHaveLength(64);
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
    expect(norm).toBeCloseTo(1, 3);

    const { results } = medDb.searchBrands('dolo 65');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name).toBe('Dolo 650');
  });

  it('finds >= 3 clashes for Grandpa and refuses swaps (ARB + diuretic in his cabinet)', () => {
    const grandpa = medDb.listPeople().find((p) => p.name === 'Grandpa');
    expect(grandpa!.brands.length).toBeGreaterThanOrEqual(3);

    const { clashes, swaps, swapRefusal } = medDb.checkCabinet(
      grandpa!.brands.map((b) => b.key),
      []
    );
    expect(clashes.length).toBeGreaterThanOrEqual(3);
    expect(swaps).toEqual([]);
    expect(swapRefusal?.reasons).toContain('an ACE inhibitor or ARB together with a diuretic');
  });

  it('suggests a swap for Dad: famotidine instead of omeprazole next to clopidogrel', () => {
    const dad = medDb.listPeople().find((p) => p.name === 'Dad');
    const { clashes, swaps, swapRefusal } = medDb.checkCabinet(dad!.brands.map((b) => b.key), []);
    expect(clashes.length).toBeGreaterThanOrEqual(2);
    expect(swapRefusal).toBeNull();
    expect(swaps.some((s) => s.forBrandKey === 'omez20' && s.ingredient === 'Famotidine')).toBe(true);
  });

  it('finds duplicate paracetamol for Mom and enzyme clash for Atorva 10 + grapefruit', () => {
    const momRes = medDb.checkCabinet(['dolo650', 'sinarest', 'pan40'], []);
    expect(momRes.clashes.some((c) => c.type === 'duplicate_ingredient')).toBe(true);

    const foodRes = medDb.checkCabinet(['atorva10'], ['grapefruitjuice']);
    expect(foodRes.clashes.some((c) => c.type === 'enzyme_clash')).toBe(true);
  });

  it('returns cabinet subgraph and expands node neighbours', () => {
    const sub = medDb.getCabinetSubgraph(['dolo650', 'sinarest'], []);
    expect(sub.nodes.length).toBeGreaterThan(2);
    expect(sub.edges.length).toBeGreaterThan(1);

    const expanded = medDb.expandNodeNeighbours('Ingredient', 'Paracetamol');
    expect(expanded.nodes.length).toBeGreaterThan(2);
  });
});
