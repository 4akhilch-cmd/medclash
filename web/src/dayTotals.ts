// Adds up each shared ingredient through the day, so the schedule shows when it passes the adult limit.
import { scheduleSlotLabel, type Lang } from './i18n';
import { DAY_SCHEDULE_STRINGS } from './i18n/daySchedule';
import { TIMETABLE_SLOTS } from './timetable';
import type { CountryCode, IngredientDose, TimetablePlacement, TimetableResult, TimetableSlotKey, UnplacedDose } from './types';

/** A slot of the schedule, or the night after its last slot. */
export type DayTime = TimetableSlotKey | 'overnight';

export interface DayTotal {
  ingredient: string;
  limitMg: number;
  totalMg: number;
  /** Amount taken up to and including each slot that has a dose of this ingredient. */
  runningMg: Partial<Record<TimetableSlotKey, number>>;
  /** First time at which the total is over the adult limit, or null. */
  overAt: DayTime | null;
}

const doseOf = (p: TimetablePlacement, key: string): IngredientDose | undefined =>
  p.ingredientDoses?.find((d) => d.key === key);

/** Amount taken during the night, or null when a strength is missing. */
function overnightMg(timetable: TimetableResult, key: string): number | null {
  let total = 0;
  for (const u of timetable.unplacedDoses ?? []) {
    const dose = u.overnight?.ingredientDoses.find((d) => d.key === key);
    if (!u.overnight || !dose) continue;
    if (!dose.mg) return null;
    total += dose.mg * u.overnight.units * u.count;
  }
  return total;
}

export function dayTimeLabel(time: DayTime, lang: Lang, country: CountryCode = 'in'): string {
  return time === 'overnight' ? DAY_SCHEDULE_STRINGS[lang].overnight : scheduleSlotLabel(time, lang, country);
}

function totalFor(timetable: TimetableResult, ingredient: IngredientDose, limitMg: number): DayTotal | null {
  const runningMg: DayTotal['runningMg'] = {};
  let totalMg = 0;
  let overAt: DayTime | null = null;
  for (const slot of TIMETABLE_SLOTS) {
    const taken = timetable.slots[slot.key].filter((p) => doseOf(p, ingredient.key));
    if (taken.length === 0) continue;
    for (const p of taken) {
      const mg = doseOf(p, ingredient.key)?.mg;
      // Without a strength or a number of doses, a total would be a guess.
      if (!mg || !p.dosesPerDay) return null;
      totalMg += mg * (p.unitsPerTime ?? 1);
    }
    runningMg[slot.key] = totalMg;
    if (totalMg > limitMg) overAt ??= slot.key;
  }
  const night = overnightMg(timetable, ingredient.key);
  if (night === null) return null;
  totalMg += night;
  if (totalMg > limitMg) overAt ??= 'overnight';
  return { ingredient: ingredient.name, limitMg, totalMg, runningMg, overAt };
}

/** Totals for every ingredient that two or more medicines share and that has an adult daily limit. */
export function computeDayTotals(timetable: TimetableResult): DayTotal[] {
  // A dose missing from the day would make the total too low.
  if (!timetable.feasible || timetable.unplacedDoses?.some((u) => !u.overnight)) return [];
  const brandsByIngredient = new Map<string, { dose: IngredientDose; brands: Set<string> }>();
  for (const p of Object.values(timetable.slots).flat()) {
    for (const dose of p.ingredientDoses ?? []) {
      const entry = brandsByIngredient.get(dose.key) ?? { dose, brands: new Set<string>() };
      entry.brands.add(p.brandKey);
      brandsByIngredient.set(dose.key, entry);
    }
  }
  return [...brandsByIngredient.values()].flatMap(({ dose, brands }) => {
    if (brands.size < 2 || !dose.maxDailyMg) return [];
    const total = totalFor(timetable, dose, dose.maxDailyMg);
    return total ? [total] : [];
  });
}

export function unplacedText(u: UnplacedDose, lang: Lang): string {
  const s = DAY_SCHEDULE_STRINGS[lang];
  return u.overnight ? s.overnightDose(u.brandName, u.count * u.overnight.units) : s.unplaced(u.brandName, u.count);
}

/** Plain sentences for the doctor sheet and shared text: limits passed and doses not shown. */
export function dayScheduleWarnings(timetable: TimetableResult, lang: Lang, country: CountryCode = 'in'): string[] {
  const s = DAY_SCHEDULE_STRINGS[lang];
  const mg = (n: number) => n.toLocaleString('en-US');
  const over = computeDayTotals(timetable).flatMap((d) =>
    d.overAt
      ? [`${s.overTitle(d.ingredient, dayTimeLabel(d.overAt, lang, country))}. ${s.overDetail(mg(d.totalMg), mg(d.limitMg))}`]
      : []
  );
  return [...over, ...(timetable.unplacedDoses ?? []).map((u) => unplacedText(u, lang))];
}
