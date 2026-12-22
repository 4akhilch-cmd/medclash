import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { detectDefaultCountry } from '../src/country';
import { bootNodeDb } from '../src/db';
import { encodeCabinetHash } from '../src/shareHash';
import { STRINGS } from '../src/i18n';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(
  path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm')
);

describe('country default from browser locale', () => {
  it('maps en-US to us', () => {
    expect(detectDefaultCountry(['en-US'], '', null)).toBe('us');
  });
  it('maps en-IN, hi and te to in', () => {
    expect(detectDefaultCountry(['en-IN'], '', null)).toBe('in');
    expect(detectDefaultCountry(['hi'], '', null)).toBe('in');
    expect(detectDefaultCountry(['hi-IN'], '', null)).toBe('in');
    expect(detectDefaultCountry(['te'], '', null)).toBe('in');
  });
  it('falls back to us for anything else', () => {
    expect(detectDefaultCountry(['fr-FR'], '', null)).toBe('us');
    expect(detectDefaultCountry(['en-GB'], '', null)).toBe('us');
    expect(detectDefaultCountry([], '', null)).toBe('us');
  });
  it('lets a saved choice or ?country= override the locale', () => {
    expect(detectDefaultCountry(['en-US'], '', 'in')).toBe('in');
    expect(detectDefaultCountry(['en-IN'], '?country=us', null)).toBe('us');
  });
  it('keeps the country in shared cabinet links', () => {
    expect(encodeCabinetHash(['tylenolextrastrength500'], [], 'us')).toContain('country=us');
  });
});

describe('country switch loads that pack', () => {
  const inDb = bootNodeDb(wasmBytes, undefined, 'in');
  const usDb = bootNodeDb(wasmBytes, undefined, 'us');

  it('household differs per country', () => {
    const inMom = inDb.listPeople().find((p) => p.name === 'Mom')!;
    const usMom = usDb.listPeople().find((p) => p.name === 'Mom')!;
    expect(inMom.brands.map((b) => b.key)).toEqual(expect.arrayContaining(['dolo650', 'sinarest']));
    expect(usMom.brands.map((b) => b.key)).toEqual(
      expect.arrayContaining(['tylenolextrastrength500', 'nyquilseverecoldflu'])
    );
    expect(usMom.brands.map((b) => b.key)).not.toContain('dolo650');
  });

  it('US Mom shows the hidden duplicate acetaminophen', () => {
    const usMom = usDb.listPeople().find((p) => p.name === 'Mom')!;
    const res = usDb.checkCabinet(usMom.brands.map((b) => b.key), []);
    expect(res.clashes.some((c) => c.type === 'duplicate_ingredient')).toBe(true);
  });

  it('India Mom (Dolo 650 + Sinarest) clashes on paracetamol', () => {
    const res = inDb.checkCabinet(['dolo650', 'sinarest'], []);
    expect(res.clashes.some((c) => c.type === 'duplicate_ingredient')).toBe(true);
  });

  it('brand search results follow the country', () => {
    const usHits = usDb.searchBrands('tylenol').results.map((b) => b.name);
    const inHits = inDb.searchBrands('tylenol').results.map((b) => b.name);
    expect(usHits.some((n) => /tylenol/i.test(n))).toBe(true);
    expect(inHits.some((n) => /tylenol/i.test(n))).toBe(false);
    const inDolo = inDb.searchBrands('dolo 65').results.map((b) => b.name);
    const usDolo = usDb.searchBrands('dolo 65').results.map((b) => b.name);
    expect(inDolo).toContain('Dolo 650');
    expect(usDolo).not.toContain('Dolo 650');
  });

  it('has the new hero line and country strings in en/hi/te', () => {
    expect(STRINGS.en.heroHeadline).toBe(
      "Catch the double dose hiding in your family's medicine cabinet."
    );
    for (const lang of ['en', 'hi', 'te'] as const) {
      expect(STRINGS[lang].countryLabel.length).toBeGreaterThan(1);
      expect(STRINGS[lang].tourStep3Title.length).toBeGreaterThan(5);
      expect(STRINGS[lang].heroProofDetail).toMatch(/36.*26/);
      expect(STRINGS[lang].heroProofScore).toBe('37/40');
    }
    expect(STRINGS.en.tourStep3Title).toBe('Now the hardest case: one ingredient, hundreds of brands');
  });
});

describe('headline duplicate cards show the daily total at household doses', () => {
  const inDb = bootNodeDb(wasmBytes, undefined, 'in');
  const usDb = bootNodeDb(wasmBytes, undefined, 'us');
  const dupDetail = (db: ReturnType<typeof bootNodeDb>, keys: string[], person?: string) =>
    db.checkCabinet(keys, [], person).clashes.find((c) => c.type === 'duplicate_ingredient')?.detail ?? '';

  it('US Mom: Tylenol Extra Strength + NyQuil = 4,300 mg/day, over the 4,000 mg max', () => {
    const d = dupDetail(usDb, ['tylenolextrastrength500', 'nyquilseverecoldflu'], 'Mom');
    expect(d).toContain('4,300 mg/day');
    expect(d).toContain('OVER');
  });

  it('India Mom: Dolo 650 + Sinarest = 4,100 mg/day, over the 4,000 mg max', () => {
    const d = dupDetail(inDb, ['dolo650', 'sinarest'], 'Mom');
    expect(d).toContain('4,100 mg/day');
    expect(d).toContain('OVER');
  });
});

describe('US cards use the US drug name', () => {
  it('says Acetaminophen (paracetamol) in the US, Paracetamol in India', () => {
    const us = bootNodeDb(wasmBytes, undefined, 'us').checkCabinet(['tylenolextrastrength500', 'nyquilseverecoldflu'], []);
    const ind = bootNodeDb(wasmBytes, undefined, 'in').checkCabinet(['dolo650', 'sinarest'], []);
    expect(us.clashes[0].title).toContain('Acetaminophen (paracetamol)');
    expect(ind.clashes[0].title).toContain('Paracetamol');
    expect(ind.clashes[0].title).not.toContain('Acetaminophen');
  });
});
