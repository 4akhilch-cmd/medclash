import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { PASTE_LIST_STRINGS } from '../src/i18n/pasteList';
import {
  cleanPastedEntry,
  collectPasteAdditions,
  initialPastePicks,
  matchPastedList,
  splitPastedLines,
} from '../src/pasteList';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const db = bootNodeDb(wasmBytes, undefined, 'in');
const allBrands = db.getAllBrands();
const searchFn = (q: string, limit = 6) => db.searchBrands(q, limit).results;

describe('Paste a list parser and matcher', () => {
  it('splits newline and comma separated lists and drops blanks', () => {
    expect(splitPastedLines('Dolo 650\nSinarest, Pan 40\n\n  , Ecosprin 75 ')).toEqual([
      'Dolo 650',
      'Sinarest',
      'Pan 40',
      'Ecosprin 75',
    ]);
  });

  it('cleans discharge-note prefixes and dosing tails while keeping strengths', () => {
    expect(cleanPastedEntry('1. Tab. Dolo 650 mg 1-0-1 after food')).toBe('Dolo 650');
    expect(cleanPastedEntry('- Cap. Omez 20 BD before breakfast')).toBe('Omez 20');
    expect(cleanPastedEntry('• Pan 40 (pantoprazole) OD for 7 days')).toBe('Pan 40');
  });

  it('classifies exact names as matched, fuzzy/ambiguous as confirm, and unknown as not_found without dropping any', async () => {
    const text = [
      '1. Tab. Dolo 650 mg 1-0-1',
      'Sinarest, Bruffen 400',
      'XyzzyUnknownHerb 999',
    ].join('\n');

    const lines = await matchPastedList(text, searchFn, allBrands);
    expect(lines).toHaveLength(4);

    expect(lines[0]).toMatchObject({ state: 'matched', matched: { key: 'dolo650' } });
    expect(lines[1]).toMatchObject({ state: 'matched', matched: { key: 'sinarest' } });
    expect(lines[2]!.state).toBe('confirm');
    expect(lines[2]!.choices.some((c) => c.key === 'brufen400')).toBe(true);
    expect(lines[3]).toMatchObject({
      raw: 'XyzzyUnknownHerb 999',
      state: 'not_found',
      choices: [],
    });
  });

  it('does not auto-select confirm or not_found lines and skips brands already in cabinet', async () => {
    const lines = await matchPastedList('Dolo 650\nSinarest\nBruffen 400\nUnknownMed 10', searchFn, allBrands);
    const picks = initialPastePicks(lines, ['dolo650']);

    expect(picks[lines[0]!.id]).toBeNull(); // already in cabinet
    expect(picks[lines[1]!.id]?.key).toBe('sinarest'); // exact match, new
    expect(picks[lines[2]!.id]).toBeNull(); // confirm requires explicit click
    expect(picks[lines[3]!.id]).toBeNull(); // not found

    expect(collectPasteAdditions(picks, ['dolo650']).map((b) => b.key)).toEqual(['sinarest']);

    // Once caregiver confirms Brufen 400, both are collected without duplicates
    const brufen = lines[2]!.choices.find((c) => c.key === 'brufen400')!;
    picks[lines[2]!.id] = brufen;
    expect(collectPasteAdditions(picks, ['dolo650']).map((b) => b.key)).toEqual(['sinarest', 'brufen400']);
  });

  it('provides en, hi, and te copy with not-checked pharmacist guidance and never says safe', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = PASTE_LIST_STRINGS[lang];
      const allText = [s.triggerLabel, s.privacyNote, s.notFoundHint, s.confirmRule, s.addBtn(2)].join(' ');
      expect(allText.toLowerCase()).not.toMatch(/\bsafe\b/);
      expect(s.notFoundHint.length).toBeGreaterThan(8);
    }
    expect(PASTE_LIST_STRINGS.en.notFoundHint.toLowerCase()).toContain('not checked');
    expect(PASTE_LIST_STRINGS.en.notFoundHint.toLowerCase()).toContain('pharmacist');
  });
});
