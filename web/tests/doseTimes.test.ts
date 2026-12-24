import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeDayTotals, dayScheduleWarnings } from '../src/dayTotals';
import { bootNodeDb } from '../src/db';
import { doseTimes } from '../src/doseTimes';

describe('times a day and units each time', () => {
  it.each([
    ['2 caplets 3x daily (label max)', 6, { units: 2, times: 3, overnight: 0 }],
    ['2 caplets at bedtime + 2 overnight', 4, { units: 2, times: 1, overnight: 1 }],
    ['1 tab 4 times daily for fever', 4, { units: 1, times: 4, overnight: 0 }],
    ['1 tab at bedtime', 1, { units: 1, times: 1, overnight: 0 }],
    ['', 1, { units: 1, times: 1, overnight: 0 }],
  ])('%s', (text, perDay, expected) => expect(doseTimes(text, perDay)).toEqual(expected));
});

describe("US Mom's day", () => {
  const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));
  const day = bootNodeDb(wasm, undefined, 'us').buildDailyTimetable('Mom', []);
  const slotsOf = (name: string) =>
    Object.entries(day.slots).filter(([, ps]) => ps.some((p) => p.brandName.startsWith(name))).map(([slot]) => slot);

  it('keeps the night medicine out of the daytime', () => expect(slotsOf('NyQuil')).toEqual(['bedtime']));

  it('shows two Tylenol caplets three times, not six single ones', () => expect(slotsOf('Tylenol')).toHaveLength(3));

  it('adds up to the same total as the clash card, and passes the limit overnight', () => {
    expect(computeDayTotals(day)[0]).toMatchObject({ totalMg: 4300, limitMg: 4000, overAt: 'overnight' });
    expect(dayScheduleWarnings(day, 'en')[0]).toContain('Overnight');
  });

  it('places Synthroid in the morning empty-stomach slot when spacing rules allow it', () => {
    expect(slotsOf('Synthroid')).toEqual(['empty_stomach']);
    expect(slotsOf('Tums')).toEqual(['lunch']);
  });
});
