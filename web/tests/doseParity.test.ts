import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('Duplicate ingredient doses: person-scoped & Custom unknown', () => {
  const wasmBytes = fs.readFileSync(wasmPath);
  const inDb = bootNodeDb(wasmBytes, undefined, 'in');
  const usDb = bootNodeDb(wasmBytes, undefined, 'us');

  it('India Custom cabinet with Dolo 650 + Sinarest does NOT borrow Mom doses', () => {
    for (const personArg of [undefined, '', 'Custom']) {
      const res = inDb.checkCabinet(['dolo650', 'sinarest'], [], personArg);
      const dup = res.clashes.find((c) => c.type === 'duplicate_ingredient');
      expect(dup, `duplicate clash missing for person=${String(personArg)}`).toBeDefined();
      expect(dup!.detail.toLowerCase()).toContain('daily total is unknown');
      expect(dup!.detail.toLowerCase()).toContain('no dose');
      expect(dup!.detail).toContain('4,000 mg/day');
      expect(dup!.detail).not.toContain('4,100');
      expect(dup!.detail).not.toContain('OVER');
      expect(dup!.detail.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });

  it('US Custom cabinet with Tylenol Extra Strength + NyQuil does NOT borrow Mom doses', () => {
    for (const personArg of [undefined, '', 'Custom']) {
      const res = usDb.checkCabinet(['tylenolextrastrength500', 'nyquilseverecoldflu'], [], personArg);
      const dup = res.clashes.find((c) => c.type === 'duplicate_ingredient');
      expect(dup, `duplicate clash missing for person=${String(personArg)}`).toBeDefined();
      expect(dup!.detail.toLowerCase()).toContain('daily total is unknown');
      expect(dup!.detail.toLowerCase()).toContain('no dose');
      expect(dup!.detail).toContain('4,000 mg/day');
      expect(dup!.detail).not.toContain('4,300');
      expect(dup!.detail).not.toContain('OVER');
      expect(dup!.detail.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });

  it('Another person (Grandpa) does NOT borrow Mom doses', () => {
    const res = inDb.checkCabinet(['dolo650', 'sinarest'], [], 'Grandpa');
    const dup = res.clashes.find((c) => c.type === 'duplicate_ingredient');
    expect(dup).toBeDefined();
    expect(dup!.detail.toLowerCase()).toContain('daily total is unknown');
    expect(dup!.detail).not.toContain('4,100');
  });

  it('Partial stored doses (Mom + unstored Crocin Cold & Flu) leaves daily total unknown', () => {
    const res = inDb.checkCabinet(['dolo650', 'crocincoldandflu'], [], 'Mom');
    const dup = res.clashes.find((c) => c.type === 'duplicate_ingredient');
    expect(dup).toBeDefined();
    expect(dup!.detail.toLowerCase()).toContain('daily total is unknown');
    expect(dup!.detail).toContain('4,000 mg/day');
  });

  it('Preset households stay unchanged: India Mom 4,100 mg/day and US Mom 4,300 mg/day', () => {
    const inMom = inDb.checkCabinet(['dolo650', 'sinarest', 'pan40'], [], 'Mom');
    const inDup = inMom.clashes.find((c) => c.type === 'duplicate_ingredient');
    expect(inDup).toBeDefined();
    expect(inDup!.detail).toContain('4,100 mg/day');
    expect(inDup!.detail).toContain('4,000 mg/day');
    expect(inDup!.detail).toContain('OVER');

    const usMom = usDb.checkCabinet(['tylenolextrastrength500', 'nyquilseverecoldflu'], [], 'Mom');
    const usDup = usMom.clashes.find((c) => c.type === 'duplicate_ingredient');
    expect(usDup).toBeDefined();
    expect(usDup!.detail).toContain('4,300 mg/day');
    expect(usDup!.detail).toContain('4,000 mg/day');
    expect(usDup!.detail).toContain('OVER');
  });

  it('Raw duplicate_ingredient Cypher returns null total_daily_mg when person is empty', () => {
    const { cypher } = inDb.getQuery('duplicate_ingredient');
    const customRows = inDb.run(cypher, { brands: ['dolo650', 'sinarest'], person: '' }).rows;
    expect(customRows).toHaveLength(1);
    expect(customRows[0]!.total_daily_mg).toBeNull();
    expect(customRows[0]!.exceeds_max_daily).toBe(false);
    expect(String(customRows[0]!.explain).toLowerCase()).toContain('daily total is unknown');
    expect(String(customRows[0]!.explain)).toContain('4000');

    const momRows = inDb.run(cypher, { brands: ['dolo650', 'sinarest'], person: 'Mom' }).rows;
    expect(momRows).toHaveLength(1);
    expect(momRows[0]!.total_daily_mg).toBe(4100);
    expect(momRows[0]!.exceeds_max_daily).toBe(true);
  });
});
