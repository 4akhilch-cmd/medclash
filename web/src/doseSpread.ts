// Adds the second and later doses of each medicine to a solved daily timetable.
import type { TimeSlotDef } from './timetable';
import { doseTimes } from './doseTimes';
import type { TimetablePlacement, TimetableSlotKey, UnplacedDose } from './types';

/** Doses of one medicine are never shown closer together than this. */
const MIN_REPEAT_GAP_HOURS = 4;
const DAY_HOURS = 24;

interface SpreadInput {
  /** Slots with the first dose of every medicine; later doses are added in place. */
  slots: Record<TimetableSlotKey, TimetablePlacement[]>;
  slotDefs: readonly TimeSlotDef[];
  /** Slots each medicine may use after the food rules. */
  allowedSlots: ReadonlyMap<string, TimetableSlotKey[]>;
  /** Hours two different medicines must be kept apart (0 when no rule). */
  minGapHours: (brandA: string, brandB: string) => number;
}

/** Hours between neighbouring doses, including the night. */
function gapsBetween(hours: number[]): number[] {
  return hours.map((h, i) => {
    const next = hours[i + 1];
    return next === undefined ? hours[0]! + DAY_HOURS - h : next - h;
  });
}

function subsetsOfSize<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  return items.flatMap((item, i) =>
    subsetsOfSize(items.slice(i + 1), size - 1).map((rest) => [item, ...rest])
  );
}

/** The most even set of `count` slots that contains `first`, or null when none keeps the minimum gap. */
function mostEvenSlots(first: TimeSlotDef, options: readonly TimeSlotDef[], count: number): TimeSlotDef[] | null {
  let best: { slots: TimeSlotDef[]; smallest: number; largest: number } | null = null;
  for (const extra of subsetsOfSize(options.filter((s) => s.key !== first.key), count - 1)) {
    const slots = [first, ...extra].sort((a, b) => a.hour - b.hour);
    const gaps = gapsBetween(slots.map((s) => s.hour));
    const smallest = Math.min(...gaps);
    const largest = Math.max(...gaps);
    if (smallest < MIN_REPEAT_GAP_HOURS) continue;
    if (!best || smallest > best.smallest || (smallest === best.smallest && largest < best.largest)) {
      best = { slots, smallest, largest };
    }
  }
  return best?.slots ?? null;
}

/**
 * Spreads every medicine's remaining doses over the day as evenly as the graph's spacing rules allow.
 * Returns the doses that could not be placed, so the page can say so instead of hiding them.
 */
export function spreadDoses(input: SpreadInput): UnplacedDose[] {
  const { slots, slotDefs, allowedSlots, minGapHours } = input;
  const unplaced: UnplacedDose[] = [];
  const firstDoses = slotDefs.flatMap((slot) => slots[slot.key].map((placement) => ({ slot, placement })));

  const isFree = (brandKey: string, slot: TimeSlotDef): boolean =>
    slotDefs.every((other) =>
      slots[other.key].every(
        (p) => p.brandKey === brandKey || Math.abs(slot.hour - other.hour) >= minGapHours(brandKey, p.brandKey)
      )
    );

  for (const { slot: first, placement } of firstDoses) {
    const { units, times: wanted, overnight } = doseTimes(placement.dose, placement.dosesPerDay ?? 1);
    placement.unitsPerTime = units;
    const allowed = new Set(allowedSlots.get(placement.brandKey));
    const options = slotDefs.filter((s) => allowed.has(s.key) && isFree(placement.brandKey, s));
    let chosen: TimeSlotDef[] = [first];
    for (let count = wanted; count > 1 && chosen.length === 1; count--) {
      chosen = mostEvenSlots(first, options, count) ?? chosen;
    }
    for (const slot of chosen) {
      if (slot.key !== first.key) slots[slot.key].push({ ...placement, repeat: true });
    }
    if (overnight > 0) {
      const night = { units, ingredientDoses: placement.ingredientDoses ?? [] };
      unplaced.push({ brandName: placement.brandName, count: overnight, overnight: night });
    }
    if (chosen.length < wanted) {
      unplaced.push({ brandName: placement.brandName, count: wanted - chosen.length });
    }
  }
  return unplaced;
}
