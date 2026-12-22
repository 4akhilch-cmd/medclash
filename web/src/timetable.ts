import { spreadDoses } from './doseSpread';
import type {
  IngredientDose,
  TimetableConflict,
  TimetablePlacement,
  TimetableResult,
  TimetableRuleAttribution,
  TimetableSlotKey,
} from './types';

export interface TimeSlotDef {
  key: TimetableSlotKey;
  label: string;
  hour: number;
  foodsPresent: readonly string[];
}

export const TIMETABLE_SLOTS: readonly TimeSlotDef[] = [
  { key: 'empty_stomach', label: 'Morning (empty stomach, 06:30)', hour: 6.5, foodsPresent: [] },
  { key: 'breakfast', label: 'Breakfast / Chai (08:30)', hour: 8.5, foodsPresent: ['dairy', 'caffeine'] },
  { key: 'lunch', label: 'Lunch (13:00)', hour: 13.0, foodsPresent: ['dairy'] },
  { key: 'evening', label: 'Evening (18:00)', hour: 18.0, foodsPresent: ['caffeine'] },
  { key: 'bedtime', label: 'Bedtime (22:00)', hour: 22.0, foodsPresent: [] },
];

const SLOT_BY_KEY = new Map<TimetableSlotKey, TimeSlotDef>(
  TIMETABLE_SLOTS.map((s) => [s.key, s])
);

interface RawIngredientDose {
  key?: string;
  name?: string;
  mg?: number | null;
  max_daily_mg?: number | null;
}

interface RawSpacingConstraint {
  other_type?: string;
  other_key?: string;
  other_name?: string;
  ingredient?: string;
  other_ingredient?: string;
  hours?: number;
  reason?: string;
  source?: string;
}

export interface TimetableQueryRow {
  brand_key?: string;
  brand_name?: string;
  dose?: string;
  doses_per_day?: number;
  ingredients?: string[];
  ingredient_keys?: string[];
  ingredient_doses?: RawIngredientDose[];
  drug_classes?: string[];
  drug_spacing?: RawSpacingConstraint[];
  food_spacing?: RawSpacingConstraint[];
}

const numberOrNull = (v: unknown): number | null => (typeof v === 'number' ? v : null);

function ingredientDosesOf(row: TimetableQueryRow): IngredientDose[] {
  return (row.ingredient_doses ?? []).map((d) => ({
    key: String(d.key ?? ''),
    name: String(d.name ?? ''),
    mg: numberOrNull(d.mg),
    maxDailyMg: numberOrNull(d.max_daily_mg),
  }));
}

function emptySlots(): Record<TimetableSlotKey, TimetablePlacement[]> {
  return {
    empty_stomach: [],
    breakfast: [],
    lunch: [],
    evening: [],
    bedtime: [],
  };
}

function preferredSlots(row: TimetableQueryRow): { order: TimetableSlotKey[]; reason: string } {
  const doseRaw = String(row.dose ?? '').trim();
  const doseLow = doseRaw.toLowerCase();

  if (doseLow.includes('empty stomach') || doseLow.includes('before breakfast')) {
    return {
      order: ['empty_stomach', 'bedtime', 'evening', 'lunch', 'breakfast'],
      reason: `Prescribed timing hint ('${doseRaw}') places this dose on an empty stomach (06:30).`,
    };
  }
  if (doseLow.includes('after lunch') || doseLow.includes('with lunch') || doseLow.includes('lunch')) {
    return {
      order: ['lunch', 'evening', 'breakfast', 'bedtime', 'empty_stomach'],
      reason: `Prescribed timing hint ('${doseRaw}') places this dose at Lunch (13:00).`,
    };
  }
  if (doseLow.includes('bedtime') || doseLow.includes('night') || doseLow.includes('after dinner')) {
    return {
      order: ['bedtime', 'evening', 'lunch', 'breakfast', 'empty_stomach'],
      reason: `Prescribed timing hint ('${doseRaw}') places this dose at Bedtime (22:00).`,
    };
  }
  if (doseLow.includes('evening')) {
    return {
      order: ['evening', 'bedtime', 'lunch', 'breakfast', 'empty_stomach'],
      reason: `Prescribed timing hint ('${doseRaw}') places this dose in the Evening (18:00).`,
    };
  }
  if (doseLow.includes('twice daily') || doseLow.includes('2x') || doseLow.split(/\s+/).includes('bd')) {
    return {
      order: ['breakfast', 'lunch', 'evening', 'bedtime', 'empty_stomach'],
      reason: `Twice-daily dosing ('${doseRaw}'): the first dose is at Breakfast (08:30) and the second is spread later in the day, subject to doctor confirmation.`,
    };
  }
  if (doseLow.includes('morning') || doseLow.includes('breakfast')) {
    return {
      order: ['breakfast', 'empty_stomach', 'lunch', 'evening', 'bedtime'],
      reason: `Prescribed timing hint ('${doseRaw}') places this dose in the morning (Breakfast, 08:30).`,
    };
  }

  const classes = new Set((row.drug_classes ?? []).map(String));
  const ings = new Set((row.ingredient_keys ?? []).map((k) => String(k).toLowerCase()));

  if (ings.has('levothyroxine') || classes.has('Thyroid Hormone')) {
    return {
      order: ['empty_stomach', 'bedtime', 'evening', 'lunch', 'breakfast'],
      reason: 'Thyroid hormone is best absorbed on an empty stomach (early morning or bedtime away from meals).',
    };
  }
  if (classes.has('PPI')) {
    return {
      order: ['empty_stomach', 'lunch', 'evening', 'breakfast', 'bedtime'],
      reason: 'Proton pump inhibitors work best 30–60 min before a meal.',
    };
  }
  if (classes.has('Loop Diuretic') || classes.has('Thiazide Diuretic')) {
    return {
      order: ['breakfast', 'lunch', 'empty_stomach', 'evening', 'bedtime'],
      reason: 'Diuretics are typically taken earlier in the day to avoid nighttime urination.',
    };
  }
  if (classes.has('Statin')) {
    return {
      order: ['bedtime', 'evening', 'lunch', 'breakfast', 'empty_stomach'],
      reason: 'Statins are commonly taken in the evening or at bedtime.',
    };
  }
  return {
    order: ['breakfast', 'lunch', 'evening', 'bedtime', 'empty_stomach'],
    reason: 'Standard daily dosing slot with no meal conflict found in our data.',
  };
}

function foodDistanceOk(slot: TimeSlotDef, foodKey: string, minHours: number): boolean {
  for (const other of TIMETABLE_SLOTS) {
    if (other.foodsPresent.includes(foodKey)) {
      if (Math.abs(slot.hour - other.hour) < minHours) {
        return false;
      }
    }
  }
  return true;
}

function drugSpacingPath(b1: string, i1: string, i2: string, b2: string): string {
  return `${b1} -[CONTAINS]-> ${i1} -[SPACE_APART]-> ${i2} <-[CONTAINS]- ${b2}`;
}

function foodSpacingPath(b1: string, i1: string, foodName: string): string {
  return `${b1} -[CONTAINS]-> ${i1} -[SPACE_APART]-> ${foodName}`;
}

/**
 * Deterministic backtracking daily timetable solver matching `data/medclash/timetable.py`.
 * Places each brand into one of 5 everyday Indian household slots while satisfying
 * every drug-drug and drug-food SPACE_APART hour constraint from Relate.
 */
export function solveTimetableFromRows(
  rows: TimetableQueryRow[],
  person: string | null,
  cypher: string,
  querySource: string,
  elapsedMs: number
): TimetableResult {
  if (rows.length === 0) {
    return {
      person,
      feasible: true,
      empty: true,
      slots: emptySlots(),
      conflicts: [],
      cypher,
      querySource,
      elapsedMs,
    };
  }

  const byKey = new Map<string, TimetableQueryRow>();
  for (const r of rows) {
    const k = String(r.brand_key ?? '');
    if (k) byKey.set(k, r);
  }

  const domains = new Map<string, TimetableSlotKey[]>();
  const prefReasons = new Map<string, string>();
  const impossibleReasons: TimetableConflict[] = [];

  for (const r of rows) {
    const bkey = String(r.brand_key ?? '');
    const bname = String(r.brand_name ?? bkey);
    const { order, reason } = preferredSlots(r);
    prefReasons.set(bkey, reason);
    const foodRules = Array.isArray(r.food_spacing) ? r.food_spacing : [];

    const allowed: TimetableSlotKey[] = [];
    for (const skey of order) {
      const slot = SLOT_BY_KEY.get(skey)!;
      const ok = foodRules.every((fr) =>
        foodDistanceOk(slot, String(fr.other_key ?? ''), Number(fr.hours ?? 0))
      );
      if (ok) allowed.push(skey);
    }

    if (allowed.length === 0) {
      for (const fr of foodRules) {
        impossibleReasons.push({
          brand: bname,
          other: String(fr.other_name ?? ''),
          hours: Number(fr.hours ?? 0),
          reason: String(fr.reason ?? ''),
          source: String(fr.source ?? 'FDA Drug Label'),
          path: foodSpacingPath(bname, String(fr.ingredient ?? ''), String(fr.other_name ?? '')),
        });
      }
    }
    domains.set(bkey, allowed);
  }

  interface PairRule {
    b1: string;
    b2: string;
    i1: string;
    i2: string;
    hours: number;
    reason: string;
    source: string;
  }

  const pairRules = new Map<string, PairRule>();
  for (const r of rows) {
    const b1 = String(r.brand_key ?? '');
    for (const dr of Array.isArray(r.drug_spacing) ? r.drug_spacing : []) {
      const b2 = String(dr.other_key ?? '');
      if (!byKey.has(b2)) continue;
      const pairKey = b1 < b2 ? `${b1}|${b2}` : `${b2}|${b1}`;
      const hrs = Number(dr.hours ?? 0);
      const prev = pairRules.get(pairKey);
      if (!prev || hrs > prev.hours) {
        pairRules.set(pairKey, {
          b1: String(r.brand_name ?? b1),
          b2: String(dr.other_name ?? b2),
          i1: String(dr.ingredient ?? ''),
          i2: String(dr.other_ingredient ?? ''),
          hours: hrs,
          reason: String(dr.reason ?? ''),
          source: String(dr.source ?? 'FDA Drug Label'),
        });
      }
    }
  }

  const orderedKeys = Array.from(byKey.keys()).sort((a, b) => {
    const domDiff = (domains.get(a)?.length ?? 0) - (domains.get(b)?.length ?? 0);
    if (domDiff !== 0) return domDiff;
    const degDiff =
      (byKey.get(b)?.drug_spacing?.length ?? 0) - (byKey.get(a)?.drug_spacing?.length ?? 0);
    if (degDiff !== 0) return degDiff;
    return a.localeCompare(b);
  });

  const assignment = new Map<string, TimetableSlotKey>();

  const consistent = (bkey: string, skey: TimetableSlotKey): boolean => {
    const slot = SLOT_BY_KEY.get(skey)!;
    for (const [otherKey, otherSkey] of assignment.entries()) {
      const pairKey = bkey < otherKey ? `${bkey}|${otherKey}` : `${otherKey}|${bkey}`;
      const rule = pairRules.get(pairKey);
      if (rule && Math.abs(slot.hour - SLOT_BY_KEY.get(otherSkey)!.hour) < rule.hours) {
        return false;
      }
    }
    return true;
  };

  const solve = (idx: number): boolean => {
    if (idx === orderedKeys.length) return true;
    const bkey = orderedKeys[idx]!;
    for (const skey of domains.get(bkey) ?? []) {
      if (consistent(bkey, skey)) {
        assignment.set(bkey, skey);
        if (solve(idx + 1)) return true;
        assignment.delete(bkey);
      }
    }
    return false;
  };

  const feasible = impossibleReasons.length === 0 && solve(0);

  if (!feasible) {
    const conflicts: TimetableConflict[] = [...impossibleReasons];
    for (const rule of pairRules.values()) {
      conflicts.push({
        brand: rule.b1,
        other: rule.b2,
        hours: rule.hours,
        reason: rule.reason,
        source: rule.source,
        path: drugSpacingPath(rule.b1, rule.i1, rule.i2, rule.b2),
      });
    }
    return {
      person,
      feasible: false,
      empty: false,
      slots: emptySlots(),
      conflicts,
      message:
        'No daily schedule within 06:30–22:00 satisfies every SPACE_APART rule simultaneously. Review the conflicting spacing rules below with your doctor or pharmacist.',
      cypher,
      querySource,
      elapsedMs,
    };
  }

  const slotsOut = emptySlots();
  for (const [bkey, skey] of assignment.entries()) {
    const r = byKey.get(bkey)!;
    const bname = String(r.brand_name ?? bkey);
    const rulesApplied: TimetableRuleAttribution[] = [];

    for (const fr of Array.isArray(r.food_spacing) ? r.food_spacing : []) {
      rulesApplied.push({
        rule: `Spaced ≥ ${fr.hours}h from ${fr.other_name}: ${fr.reason}`,
        path: foodSpacingPath(bname, String(fr.ingredient ?? ''), String(fr.other_name ?? '')),
        source: String(fr.source ?? 'FDA Drug Label'),
      });
    }

    for (const dr of Array.isArray(r.drug_spacing) ? r.drug_spacing : []) {
      const otherKey = String(dr.other_key ?? '');
      const otherSkey = assignment.get(otherKey);
      if (otherSkey) {
        const otherLabel = SLOT_BY_KEY.get(otherSkey)?.label ?? otherSkey;
        rulesApplied.push({
          rule: `Spaced ≥ ${dr.hours}h from ${dr.other_name} (${otherLabel}): ${dr.reason}`,
          path: drugSpacingPath(
            bname,
            String(dr.ingredient ?? ''),
            String(dr.other_ingredient ?? ''),
            String(dr.other_name ?? '')
          ),
          source: String(dr.source ?? 'FDA Drug Label'),
        });
      }
    }

    if (rulesApplied.length === 0) {
      const ingList = (r.ingredients ?? []).join(', ');
      const clsList = (r.drug_classes ?? []).join(', ');
      const path = clsList
        ? `${bname} -[CONTAINS]-> ${ingList} -[IN_CLASS]-> ${clsList}`
        : `${bname} -[CONTAINS]-> ${ingList}`;
      rulesApplied.push({
        rule: prefReasons.get(bkey) ?? 'Standard daily dosing slot.',
        path,
        source: '',
      });
    }

    slotsOut[skey].push({
      brandKey: bkey,
      brandName: bname,
      dose: String(r.dose ?? ''),
      ingredients: Array.isArray(r.ingredients) ? r.ingredients.map(String) : [],
      rules: rulesApplied,
      dosesPerDay: person ? Number(r.doses_per_day ?? 1) : null,
      ingredientDoses: ingredientDosesOf(r),
    });
  }

  const unplacedDoses = spreadDoses({
    slots: slotsOut,
    slotDefs: TIMETABLE_SLOTS,
    allowedSlots: domains,
    minGapHours: (a, b) => pairRules.get(a < b ? `${a}|${b}` : `${b}|${a}`)?.hours ?? 0,
  });

  return {
    person,
    feasible: true,
    empty: false,
    slots: slotsOut,
    conflicts: [],
    unplacedDoses,
    cypher,
    querySource,
    elapsedMs,
  };
}
