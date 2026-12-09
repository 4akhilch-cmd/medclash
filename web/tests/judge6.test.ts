import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { askCaregiverInBrowser } from '../src/caregiverAsk';
import { bootNodeDb } from '../src/db';
import { localizeClash } from '../src/i18n';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('review 6 web stress-test regressions (T3, T4/T5, T8, T9)', () => {
  const wasmBytes = fs.readFileSync(wasmPath);
  const medDb = bootNodeDb(wasmBytes);

  it('T3: warns explicitly when an unknown person name is asked about', () => {
    const res = askCaregiverInBrowser('Can UncleBob take Dolo 650?', medDb);
    expect(res.warning).toBeDefined();
    expect(res.warning).toContain('UncleBob');
    expect(res.headline).toContain('No household cabinet found for');
    expect(res.brandsChecked).toContain('Dolo 650');
  });

  it('T4/T5: extracts Latin Indian brand names from Hinglish and Telugu-mixed questions', () => {
    const hiRes = askCaregiverInBrowser('क्या Grandpa Dolo 650 ले सकते हैं?', medDb);
    expect(hiRes.person).toBe('Grandpa');
    expect(hiRes.brandsChecked).toContain('Dolo 650');
    expect(hiRes.intent).toBe('check');

    const teRes = askCaregiverInBrowser('Grandpa Dolo 650 తీసుకోవచ్చా?', medDb);
    expect(teRes.person).toBe('Grandpa');
    expect(teRes.brandsChecked).toContain('Dolo 650');
    expect(teRes.intent).toBe('check');
  });

  it('T8: localizes clash.detail in Hindi and Telugu rather than leaving English detail verbatim', () => {
    const grandpa = medDb.listPeople().find((p) => p.name === 'Grandpa')!;
    const { clashes } = medDb.checkCabinet(
      grandpa.brands.map((b) => b.key),
      []
    );
    expect(clashes.length).toBeGreaterThan(0);
    const first = clashes[0]!;
    const hi = localizeClash(first, 'hi');
    const te = localizeClash(first, 'te');
    expect(hi.detail).not.toBe(first.detail);
    expect(te.detail).not.toBe(first.detail);
    expect(/[\u0900-\u097F]/.test(hi.detail)).toBe(true);
    expect(/[\u0C00-\u0C7F]/.test(te.detail)).toBe(true);
  });

  it('T9: resolves Brufen to Brufen 400 (popular) for Grandpa knee pain', () => {
    const res = askCaregiverInBrowser('Can Grandpa take Brufen for knee pain?', medDb);
    expect(res.person).toBe('Grandpa');
    expect(res.verdict).toBe('CLASH_FOUND');
    expect(res.brandsChecked[0]).toBe('Brufen 400');
  });
});
