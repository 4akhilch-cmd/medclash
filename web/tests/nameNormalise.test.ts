import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { expandAbbreviations, normaliseQuery, replaceNumberWords, spokenNumber } from '../src/nameNormalise';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('name normalisation (mirror of data/medclash/name_normalise.py)', () => {
  it('turns spoken numbers into digits', () => {
    expect(spokenNumber(['six', 'fifty'])).toBe(650);
    expect(spokenNumber(['six', 'five', 'zero'])).toBe(650);
    expect(spokenNumber(['five', 'hundred'])).toBe(500);
    expect(spokenNumber(['one', 'twenty', 'five'])).toBe(125);
    expect(spokenNumber(['dolo'])).toBeNull();
    expect(replaceNumberWords('dolo six fifty')).toBe('dolo 650');
    expect(replaceNumberWords('One A Day')).toBe('One A Day');
  });

  it('expands abbreviations and transliterates Devanagari and Telugu', () => {
    expect(expandAbbreviations('Tylenol XS')).toBe('Tylenol extra strength');
    expect(normaliseQuery('डोलो ६५०')).toBe('dolo 650');
    expect(normaliseQuery('सिनारेस्ट')).toBe('sinarest');
    expect(normaliseQuery('సినారెస్ట్')).toBe('sinarest');
    expect(normaliseQuery('  ')).toBe('');
  });

  it('is idempotent', () => {
    for (const q of ['dolo six fifty', 'tylenol xs', 'डोलो ६५०']) {
      expect(normaliseQuery(normaliseQuery(q))).toBe(normaliseQuery(q));
    }
  });
});

describe('brand search uses normalised queries', () => {
  const medDb = bootNodeDb(fs.readFileSync(wasmPath));

  it('finds Dolo 650 from a spoken or Devanagari name', () => {
    expect(medDb.searchBrands('dolo six fifty').results[0]?.name).toBe('Dolo 650');
    expect(medDb.searchBrands('डोलो ६५०').results[0]?.name).toBe('Dolo 650');
  });

  it('finds Sinarest from a typo', () => {
    expect(medDb.searchBrands('Sinarast').results[0]?.name).toBe('Sinarest');
  });
});