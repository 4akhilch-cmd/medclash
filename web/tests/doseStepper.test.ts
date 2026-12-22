import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { computeDayTotals } from '../src/dayTotals';
import { bootNodeDb } from '../src/db';
import { doseBar, parseDoseFact } from '../src/doseFacts';
import {
  applyDoseOverridesToClashes,
  applyDoseOverridesToTimetable,
  MAX_TABLETS_PER_DAY,
  stepDose,
} from '../src/doseOverrides';
import { CLASH_CARD_STRINGS } from '../src/i18n/clashCard';
import { DOSE_STEPPER_STRINGS } from '../src/i18n/doseStepper';
import type { BrandSummary } from '../src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const db = bootNodeDb(wasmBytes, undefined, 'in');
const brands = new Map<string, BrandSummary>(db.getAllBrands().map((b) => [b.key, b]));

describe('dose steppers and live recompute', () => {
  it('steps from not set to 1, clamps at max, and steps from 1 back to not set', () => {
    expect(stepDose(null, 1)).toBe(1);
    expect(stepDose(1, 1)).toBe(2);
    expect(stepDose(MAX_TABLETS_PER_DAY, 1)).toBe(MAX_TABLETS_PER_DAY);
    expect(stepDose(2, -1)).toBe(1);
    expect(stepDose(1, -1)).toBeNull();
    expect(stepDose(null, -1)).toBeNull();
  });

  it('loads stored doses_per_day for preset household members', () => {
    const mom = db.listPeople().find((p) => p.name === 'Mom');
    expect(mom).toBeDefined();
    const byKey = new Map(mom!.brands.map((b) => [b.key, b.dosesPerDay]));
    expect(byKey.get('dolo650')).toBe(4);
    expect(byKey.get('sinarest')).toBe(3);
  });

  it('recomputes daily total, breakdown, and dose bar immediately when doses change', () => {
    const base = db.checkCabinet(['dolo650', 'sinarest'], [], 'Mom').clashes;

    const lowered = applyDoseOverridesToClashes(base, brands, { dolo650: 3, sinarest: 3 });
    const fact = parseDoseFact(lowered[0]!);
    expect(fact).toEqual({
      kind: 'daily',
      ingredient: 'Paracetamol',
      totalMg: 3450,
      limitMg: 4000,
      overMg: 0,
      isOver: false,
      breakdown: '650 mg × 3 + 500 mg × 3',
    });
    expect(doseBar(fact! as Extract<typeof fact, { kind: 'daily' }>)).toEqual({ fillPct: 86.3, limitPct: 100 });
    expect(lowered[0]!.detail.toLowerCase()).not.toMatch(/\bsafe\b/);
    expect(lowered[0]!.severity).toBe('major');
  });

  it('formats custom brand strengths like 325 mg × 4 + 500 mg × 5 cleanly without saying safe', () => {
    const base = db.checkCabinet(['dolo650', 'sinarest'], []).clashes;
    const customClash = {
      ...base[0]!,
      path: [
        { label: 'Brand', name: 'Brand A' },
        { rel: 'CONTAINS', dir: 'out' as const, meta: '325 mg' },
        { label: 'Ingredient', name: 'Paracetamol' },
        { rel: 'CONTAINS', dir: 'in' as const, meta: '500 mg' },
        { label: 'Brand', name: 'Brand B' },
      ],
    };
    const [updated] = applyDoseOverridesToClashes([customClash], brands, { dolo650: 4, sinarest: 5 });
    const fact = parseDoseFact(updated!);
    expect(fact).toEqual({
      kind: 'daily',
      ingredient: 'Paracetamol',
      totalMg: 3800,
      limitMg: 4000,
      overMg: 0,
      isOver: false,
      breakdown: '325 mg × 4 + 500 mg × 5',
    });
    expect(updated!.detail.toLowerCase()).not.toMatch(/\bsafe\b/);
  });

  it('keeps daily total unknown until both duplicate medicines have a dose set', () => {
    const base = db.checkCabinet(['dolo650', 'sinarest'], [], 'Mom').clashes;
    const unsetBoth = applyDoseOverridesToClashes(base, brands, {});
    expect(parseDoseFact(unsetBoth[0]!)?.kind).toBe('combined');
    expect(unsetBoth[0]!.detail.toLowerCase()).toContain('daily total is unknown');

    const partial = applyDoseOverridesToClashes(base, brands, { dolo650: 4, sinarest: null });
    expect(parseDoseFact(partial[0]!)?.kind).toBe('combined');
    expect(partial[0]!.detail.toLowerCase()).toContain('daily total is unknown');
  });

  it('recomputes the daily schedule total immediately for both preset and custom cabinets', () => {
    const momTt = db.buildDailyTimetable('Mom', []);
    expect(computeDayTotals(momTt)[0]).toMatchObject({ totalMg: 4100, overAt: 'bedtime' });

    const loweredTt = applyDoseOverridesToTimetable(momTt, { dolo650: 3, sinarest: 3, pan40: 1 });
    expect(computeDayTotals(loweredTt!)[0]).toMatchObject({ totalMg: 3450, overAt: null });

    const customTt = db.buildDailyTimetable('', ['dolo650', 'sinarest']);
    expect(computeDayTotals(customTt)).toEqual([]);

    const customOneSet = applyDoseOverridesToTimetable(customTt, { dolo650: 4 });
    expect(computeDayTotals(customOneSet!)).toEqual([]);

    const customBothSet = applyDoseOverridesToTimetable(customTt, { dolo650: 4, sinarest: 3 });
    expect(computeDayTotals(customBothSet!)[0]).toMatchObject({ totalMg: 4100, overAt: 'bedtime' });
  });

  it('never says safe or recommends a dose in en, hi, or te copy', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const ds = DOSE_STEPPER_STRINGS[lang];
      const cc = CLASH_CARD_STRINGS[lang];
      const joined = [ds.changeDose, ds.tabletsPerDay, ds.notSet, ds.sessionNote, cc.atLimit, cc.withinLimit].join(' ');
      expect(joined.toLowerCase()).not.toMatch(/\bsafe\b/);
      expect(joined.toLowerCase()).not.toMatch(/take \d+/);
    }
    expect(CLASH_CARD_STRINGS.en.withinLimit.toLowerCase()).toContain('same ingredient twice');
    expect(CLASH_CARD_STRINGS.en.atLimit.toLowerCase()).toContain('same ingredient twice');
  });
});
