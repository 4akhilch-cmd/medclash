import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { askCaregiverInBrowser } from '../src/caregiverAsk';
import { bootNodeDb } from '../src/db';

const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));

describe('Ask a question answers what was asked', () => {
  const db = bootNodeDb(wasm, undefined, 'us');

  it('says the asked medicine has no clash of its own, and labels older warnings', () => {
    const r = askCaregiverInBrowser('Can Mom take Advil?', db);
    expect(r.headline).toMatch(/^Advil 200: no clash found in our data\. But this cabinet already has 2 warnings/);
    expect(r.clashes.every((c) => c.aboutQuestion === false)).toBe(true);
  });

  it('puts warnings about the asked medicine first', () => {
    const r = askCaregiverInBrowser('Can Grandpa take Advil for knee pain?', db);
    expect(r.headline).toContain('4 warnings about Advil 200');
    expect(r.clashes.map((c) => c.aboutQuestion).indexOf(false)).toBe(4);
    expect(r.notChecked).toEqual([]);
  });

  it('counts a food as the thing asked about', () => {
    const r = askCaregiverInBrowser('Can Dad have grapefruit juice with Lipitor 10?', db);
    expect(r.clashes[0]).toMatchObject({ aboutQuestion: true });
    expect(r.clashes[0]!.title).toContain('Grapefruit');
  });

  it('names a medicine it could not check instead of dropping it', () => {
    const r = askCaregiverInBrowser('Can Grandpa take Zzyxal and Advil?', db);
    expect(r.notChecked).toEqual(['Zzyxal']);
  });
});

describe('Ask a question never sounds calmer than the data', () => {
  const db = bootNodeDb(wasm, undefined, 'us');

  it('lists pairs with missing data for the asked medicine', () => {
    const r = askCaregiverInBrowser('Can Mom take Advil?', db);
    expect(r.pairGaps?.join()).toContain('Phenylephrine');
  });

  it.each(['Can Mom take Advil while pregnant?', 'Can my 5 year old take Tylenol?', 'How many Tylenol can Mom take?'])(
    'says what it does not check: %s',
    (q) => expect(askCaregiverInBrowser(q, db).outsideScope).toBe(true)
  );
});
