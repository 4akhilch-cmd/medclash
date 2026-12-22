import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { localizeClash } from '../src/i18n';

const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));

describe.each(['in', 'us'] as const)('swap ideas in the %s pack', (country) => {
  const db = bootNodeDb(wasm, undefined, country);
  const people = db.listPeople().map((p) => ({ name: p.name, keys: p.brands.map((b) => (typeof b === 'string' ? b : b.key)) }));

  it.each(people)('$name: every idea removes a clash, adds none and is fully checkable', ({ name, keys }) => {
    const before = db.checkCabinet(keys, [], name);
    for (const swap of before.swaps) {
      const after = db.checkCabinet(keys.map((k) => (k === swap.forBrandKey ? swap.swapBrandKey : k)), []);
      expect(after.clashes.length, swap.swapBrand).toBeLessThan(before.clashes.length);
      expect(after.clashes.filter((c) => c.brandKeys.includes(swap.swapBrandKey)), swap.swapBrand).toEqual([]);
      expect(db.getBrandsByKeys([swap.swapBrandKey])[0]?.unknownIngredients, swap.swapBrand).toEqual([]);
      expect(swap.ingredient).not.toBe('Montelukast');
    }
  });
});

describe('spacing advice in Hindi and Telugu', () => {
  const db = bootNodeDb(wasm, undefined, 'us');
  const spacing = db.checkCabinet(['synthroid50', 'tumsregularstrength500'], []).clashes.find((c) => c.type === 'spacing');

  it.each(['hi', 'te'] as const)('does not name the antacid as the medicine that is poorly absorbed (%s)', (lang) => {
    expect(spacing).toBeDefined();
    const { detail } = localizeClash(spacing!, lang);
    expect(detail).toContain('4');
    for (const brand of spacing!.brands) expect(detail).not.toContain(brand);
  });
});
