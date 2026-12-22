import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { computeDayTotals, dayScheduleWarnings } from '../src/dayTotals';
import { bootNodeDb } from '../src/db';
import { solveTimetableFromRows, TIMETABLE_SLOTS, type TimetableQueryRow } from '../src/timetable';

const here = path.dirname(fileURLToPath(import.meta.url));
const db = bootNodeDb(fs.readFileSync(path.resolve(here, '../node_modules/@relate/relate-wasm/relate_bg.wasm')));
const slotsWith = (tt: ReturnType<typeof solveTimetableFromRows>, brand: string) =>
  TIMETABLE_SLOTS.filter((s) => tt.slots[s.key].some((p) => p.brandKey === brand)).map((s) => s.hour);

describe('daily schedule shows every dose and what the day adds up to', () => {
  const mom = db.buildDailyTimetable('Mom', []);

  it('places all four Dolo 650 and three Sinarest doses, at least 4 hours apart', () => {
    expect(slotsWith(mom, 'dolo650')).toEqual([8.5, 13, 18, 22]);
    const sinarest = slotsWith(mom, 'sinarest');
    expect(sinarest).toHaveLength(3);
    sinarest.slice(1).forEach((h, i) => expect(h - sinarest[i]!).toBeGreaterThanOrEqual(4));
  });

  it("matches the clash card's daily total and says when the limit is passed", () => {
    const [total, ...rest] = computeDayTotals(mom);
    expect(rest).toEqual([]);
    expect(total).toMatchObject({ ingredient: 'Paracetamol', totalMg: 4100, limitMg: 4000, overAt: 'bedtime' });
    const clash = db.checkCabinet(['dolo650', 'sinarest', 'pan40'], [], 'Mom').clashes[0]!;
    expect(clash.detail).toContain('4,100 mg/day');
  });

  it.each(['en', 'hi', 'te'] as const)('puts the limit warning in the doctor sheet text (%s)', (lang) => {
    const [warning] = dayScheduleWarnings(mom, lang);
    expect(warning).toContain('4,100 mg');
    expect(warning).toContain('4,000 mg');
  });

  it('gives no total when nobody entered doses', () => {
    const custom = db.buildDailyTimetable('', ['dolo650', 'sinarest']);
    expect(Object.values(custom.slots).flat().every((p) => p.dosesPerDay === null)).toBe(true);
    expect(computeDayTotals(custom)).toEqual([]);
  });

  it('reports doses that do not fit, and then gives no total', () => {
    const row = (key: string, n: number): TimetableQueryRow => ({
      brand_key: key, brand_name: key, doses_per_day: n,
      ingredient_doses: [{ key: 'x', name: 'X', mg: 100, max_daily_mg: 500 }],
    });
    const tt = solveTimetableFromRows([row('a', 6), row('b', 1)], 'Test', '', '', 1);
    expect(tt.unplacedDoses).toEqual([{ brandName: 'a', count: 2 }]);
    expect(computeDayTotals(tt)).toEqual([]);
  });

  it('keeps later doses clear of spacing rules with other medicines', () => {
    const spacing = (other: string) => [{ other_key: other, other_name: other, hours: 4 }];
    const tt = solveTimetableFromRows(
      [
        { brand_key: 'a', brand_name: 'a', doses_per_day: 2, drug_spacing: spacing('b') },
        { brand_key: 'b', brand_name: 'b', doses_per_day: 1, drug_spacing: spacing('a') },
      ], 'Test', '', '', 1);
    const [b] = slotsWith(tt, 'b');
    slotsWith(tt, 'a').forEach((h) => expect(Math.abs(h - b!)).toBeGreaterThanOrEqual(4));
  });
});
