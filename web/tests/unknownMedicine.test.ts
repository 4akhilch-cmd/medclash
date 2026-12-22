import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { bootNodeDb } from '../src/db';
import { lookupLabel, sameIngredient } from '../src/labelLookup';

const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));
const us = bootNodeDb(wasm, undefined, 'us');
const india = bootNodeDb(wasm, undefined, 'in');
const anyClose = (db: typeof us, q: string) => db.findCloseBrands(q, 8).length > 0;

describe('a medicine we do not have is never offered as another one', () => {
  it.each(['Ozempic', 'Zzyxal', 'Trulicity', 'vitamin c', 'Prednisone', 'Nitrostat'])('%s has no close name', (q) => {
    expect(anyClose(us, q)).toBe(false);
  });

  it.each(['tylenol', 'tylenl', 'nyqil', 'advl', 'synthroyd', 'acetaminophen', 'tylenol pm'])('%s still matches', (q) => {
    expect(anyClose(us, q)).toBe(true);
  });

  it.each(['dolo 650', 'dollo', 'dolo six fifty', 'crosin', 'sinarist', 'डोलो 650', 'డోలో 650', 'क्रोसिन', 'paracetamol'])(
    '%s still matches in India',
    (q) => expect(anyClose(india, q)).toBe(true)
  );

  it('keeps every typo, spoken and Hindi or Telugu case of the name benchmark', () => {
    const cases = fs
      .readFileSync(new URL('../../eval/fuzzy_cases.jsonl', import.meta.url), 'utf8')
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as { typed: string; country: string; expected: string | null });
    const lost = cases.filter(
      (c) => c.expected && !(c.country === 'us' ? us : india).findCloseBrands(c.typed, 8).some((b) => b.key === c.expected)
    );
    expect(lost.map((c) => c.typed)).toEqual([]);
    expect(anyClose(india, 'Zzzfoo')).toBe(false);
  });
});

const reply = (status: number, body: unknown = {}) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
const LABEL_ROW = { set_id: 'abc', openfda: { brand_name: ['Store Pain Relief'], substance_name: ['ACETAMINOPHEN', 'CAFFEINE'] } };

it('does not call two different salts the same ingredient', () => {
  const label = { name: 'x', url: '', ingredients: ['magnesium carbonate'] };
  const [tums] = us.findCloseBrands('Tums', 1);
  expect(sameIngredient(label, [tums!])).toEqual([]);
  expect(sameIngredient({ ...label, ingredients: ['calcium carbonate'] }, [tums!])).toHaveLength(1);
});

describe('FDA label lookup', () => {
  it('sends only the typed name', async () => {
    const fetcher = reply(200, { results: [LABEL_ROW] });
    await lookupLabel('Store "Pain" Relief', fetcher as typeof fetch);
    const url = new URL(String(fetcher.mock.calls[0]![0]));
    expect(url.host).toBe('api.fda.gov');
    expect([...url.searchParams.keys()]).toEqual(['search', 'limit']);
    expect(url.searchParams.get('search')).toContain('"Store  Pain  Relief"');
  });

  it('finds the same ingredient in the cabinet under its other name', async () => {
    const res = await lookupLabel('Store Pain Relief', reply(200, { results: [LABEL_ROW] }) as typeof fetch);
    if (res.state !== 'found') throw new Error('expected a label');
    expect(res.label.url).toContain('setid=abc');
    expect(sameIngredient(res.label, us.getBrandsByKeys(['nyquilseverecoldflu', 'synthroid50']))).toHaveLength(1);
    expect(sameIngredient(res.label, india.getBrandsByKeys(['dolo650', 'pan40'])).map((h) => h.brand)).toEqual(['Dolo 650']);
  });

  it('tells "no such label" apart from "could not reach it"', async () => {
    expect(await lookupLabel('x', reply(404) as typeof fetch)).toEqual({ state: 'none' });
    expect(await lookupLabel('x', reply(429) as typeof fetch)).toEqual({ state: 'failed' });
    expect(await lookupLabel('x', vi.fn(() => Promise.reject(new Error('offline'))) as typeof fetch)).toEqual({ state: 'failed' });
  });
});
