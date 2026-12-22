import fs from 'node:fs';
import { expect, it } from 'vitest';
import { computeDayTotals } from '../src/dayTotals';
import { bootNodeDb } from '../src/db';
import { applyDoseOverridesToTimetable } from '../src/doseOverrides';

const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));

it('lowering NyQuil keeps it at night and updates the total', () => {
  const day = bootNodeDb(wasm, undefined, 'us').buildDailyTimetable('Mom', []);
  const doses = Object.fromEntries(Object.values(day.slots).flat().map((p) => [p.brandKey, p.dosesPerDay ?? null]));
  const next = applyDoseOverridesToTimetable(day, { ...doses, nyquilseverecoldflu: 2 })!;
  const slots = Object.entries(next.slots).filter(([, ps]) => ps.some((p) => p.brandKey === 'nyquilseverecoldflu'));
  expect(slots.map(([slot]) => slot)).toEqual(['bedtime']);
  expect(computeDayTotals(next)[0]).toMatchObject({ totalMg: 3650, overAt: null });
});
