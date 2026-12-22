// Adds up each shared ingredient through the day, so the schedule shows when it passes the adult limit.
import { STRINGS, type Lang } from './i18n';
import { DAY_SCHEDULE_STRINGS } from './i18n/daySchedule';
import { TIMETABLE_SLOTS } from './timetable';
import type { IngredientDose, TimetablePlacement, TimetableResult, TimetableSlotKey } from './types';

export interface DayTotal {
  ingredient: string;
  limitMg: number;
  totalMg: number;
  /** Amount taken up to and including each slot that has a dose of this ingredient. */
  runningMg: Partial<Record<TimetableSlotKey, number>>;
  /** First slot at which the total is over the adult limit, or null. */
  overAt: TimetableSlotKey | null;
}

const doseOf = (p: TimetablePlacement, key: string): IngredientDose | undefined =>
  p.ingredientDoses?.find((d) => d.key === key);

function totalFor(timetable: TimetableResult, ingredient: IngredientDose, limitMg: number): DayTotal | null {
  const runningMg: DayTotal['runningMg'] = {};
  let totalMg = 0;
  let overAt: TimetableSlotKey | null = null;
  for (const slot of TIMETABLE_SLOTS) {
    const taken = timetable.slots[slot.key].filter((p) => doseOf(p, ingredient.key));
    if (taken.length === 0) continue;
    for (const p of taken) {
      const mg = doseOf(p, ingredient.key)?.mg;
      // Without a strength or a number of doses, a total would be a guess.
      if (!mg || !p.dosesPerDay) return null;
      totalMg += mg;
    }
    runningMg[slot.key] = totalMg;
    if (totalMg > limitMg) overAt ??= slot.key;
  }
  return { ingredient: ingredient.name, limitMg, totalMg, runningMg, overAt };
}

/** Totals for every ingredient that two or more medicines share and that has an adult daily limit. */
export function computeDayTotals(timetable: TimetableResult): DayTotal[] {
  // A dose missing from the day would make the total too low.
  if (!timetable.feasible || timetable.unplacedDoses?.length) return [];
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

/** Plain sentences for the doctor sheet and shared text: limits passed and doses not shown. */
export function dayScheduleWarnings(timetable: TimetableResult, lang: Lang): string[] {
  const s = DAY_SCHEDULE_STRINGS[lang];
  const mg = (n: number) => n.toLocaleString('en-US');
  const over = computeDayTotals(timetable).flatMap((d) =>
    d.overAt
      ? [`${s.overTitle(d.ingredient, STRINGS[lang].scheduleSlotLabels[d.overAt])}. ${s.overDetail(mg(d.totalMg), mg(d.limitMg))}`]
      : []
  );
  return [...over, ...(timetable.unplacedDoses ?? []).map((u) => s.unplaced(u.brandName, u.count))];
}
