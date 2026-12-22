// Pure session-only dose overrides: recomputes duplicate-ingredient totals and daily schedule totals at once.
import { spreadDoses } from './doseSpread';
import { parseDoseFact } from './doseFacts';
import { TIMETABLE_SLOTS } from './timetable';
import type {
  BrandSummary,
  ClashItem,
  TimetablePlacement,
  TimetableResult,
  TimetableSlotKey,
} from './types';

export const MIN_TABLETS_PER_DAY = 1;
export const MAX_TABLETS_PER_DAY = 12;

export type DoseMap = Record<string, number | null>;

/** Steps a session dose: null -> 1 on "+", 1 -> null on "-", clamped to [1, 12]. */
export function stepDose(current: number | null, delta: 1 | -1): number | null {
  if (delta === 1) {
    return current === null ? MIN_TABLETS_PER_DAY : Math.min(MAX_TABLETS_PER_DAY, current + 1);
  }
  return current === null || current <= MIN_TABLETS_PER_DAY ? null : current - 1;
}

function normIng(name: string): string {
  const low = name.toLowerCase().trim();
  if (low.startsWith('acetaminophen') || low === 'paracetamol') return 'paracetamol';
  return low.replace(/[^a-z0-9]/g, '');
}

function parseMgFromMeta(meta: string | undefined): number | null {
  if (!meta) return null;
  const m = meta.match(/([\d,]+(?:\.\d+)?)\s*mg/i);
  if (!m) return null;
  const n = Number(m[1]!.replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function ingredientNameFromClash(clash: ClashItem): string {
  for (const step of clash.path) {
    if ('label' in step && step.label === 'Ingredient') return step.name;
  }
  return parseDoseFact(clash)?.ingredient ?? '';
}

function brandIngredientMg(
  clash: ClashItem,
  brandKey: string,
  edgeIndex: 0 | 1,
  ingredientName: string,
  brandByKey: Map<string, BrandSummary>
): number | null {
  const containsEdges = clash.path.filter(
    (s): s is { rel: string; meta?: string } => 'rel' in s && s.rel === 'CONTAINS'
  );
  const fromPath = parseMgFromMeta(containsEdges[edgeIndex]?.meta);
  if (fromPath !== null) return fromPath;
  const target = normIng(ingredientName);
  const match = brandByKey.get(brandKey)?.ingredients.find((i) => normIng(i.name) === target);
  return match && typeof match.mg === 'number' && match.mg > 0 ? match.mg : null;
}

function formatUnknownDetail(mg1: number | null, mg2: number | null, maxText: string): string {
  if (mg1 !== null && mg2 !== null) {
    const combined = mg1 + mg2;
    const limitPart = maxText ? `; adult limit: ${maxText}` : '';
    return `Daily total is unknown because no dose was entered (${mg1} mg + ${mg2} mg = ${combined} mg per combined dose${limitPart}).`;
  }
  return `Daily total is unknown because no dose was entered${maxText ? ` (adult limit: ${maxText})` : ''}.`;
}

function formatDailyDetail(
  ing: string,
  mg1: number,
  dpd1: number,
  mg2: number,
  dpd2: number,
  limitMg: number | null
): string {
  const dailyMg = mg1 * dpd1 + mg2 * dpd2;
  const math = `${mg1} mg × ${dpd1} + ${mg2} mg × ${dpd2}`;
  if (!limitMg) return `${dailyMg.toLocaleString('en-US')} mg/day of ${ing} at the current doses (${math}).`;
  const status = dailyMg > limitMg ? 'OVER' : 'within';
  return `${dailyMg.toLocaleString('en-US')} mg/day of ${ing} at the current doses — ${status} the adult max of ${limitMg.toLocaleString('en-US')} mg/day (${math}).`;
}

function overrideDuplicateClash(
  clash: ClashItem,
  brandByKey: Map<string, BrandSummary>,
  dosesByKey: DoseMap
): ClashItem {
  if (clash.type !== 'duplicate_ingredient' || clash.brandKeys.length < 2) return clash;
  const [b1k, b2k] = clash.brandKeys as [string, string];
  const dpd1 = dosesByKey[b1k] ?? null;
  const dpd2 = dosesByKey[b2k] ?? null;
  const ing = ingredientNameFromClash(clash);
  const mg1 = brandIngredientMg(clash, b1k, 0, ing, brandByKey);
  const mg2 = brandIngredientMg(clash, b2k, 1, ing, brandByKey);
  const limitMg = parseDoseFact(clash)?.limitMg ?? null;
  const maxText = limitMg ? `${limitMg.toLocaleString('en-US')} mg/day` : '';

  const detail =
    dpd1 !== null && dpd2 !== null && mg1 !== null && mg2 !== null
      ? formatDailyDetail(ing, mg1, dpd1, mg2, dpd2, limitMg)
      : formatUnknownDetail(mg1, mg2, maxText);
  return { ...clash, detail };
}

/** Recomputes duplicate-ingredient clash details using the current session doses. Never drops a clash or calls it safe. */
export function applyDoseOverridesToClashes(
  clashes: ClashItem[],
  brandByKey: Map<string, BrandSummary>,
  dosesByKey: DoseMap
): ClashItem[] {
  return clashes.map((c) => overrideDuplicateClash(c, brandByKey, dosesByKey));
}

function emptySlots(): Record<TimetableSlotKey, TimetablePlacement[]> {
  return { empty_stomach: [], breakfast: [], lunch: [], evening: [], bedtime: [] };
}

function parseFoodBlocks(p: TimetablePlacement): { food: string; hours: number }[] {
  const out: { food: string; hours: number }[] = [];
  for (const r of p.rules) {
    if (!r.path.includes('-[SPACE_APART]->') || r.path.includes('<-[CONTAINS]-')) continue;
    const hMatch = r.rule.match(/≥\s*([\d.]+)h/i);
    const foodName = r.path.split('-[SPACE_APART]->')[1]?.trim().toLowerCase() ?? '';
    const hours = hMatch ? Number(hMatch[1]) : 0;
    if (hours > 0 && foodName) out.push({ food: foodName, hours });
  }
  return out;
}

function foodMatches(slotFood: string, blockedName: string): boolean {
  if (blockedName.includes(slotFood)) return true;
  if (slotFood === 'dairy') return blockedName.includes('milk') || blockedName.includes('calcium');
  if (slotFood === 'caffeine') {
    return blockedName.includes('chai') || blockedName.includes('coffee') || blockedName.includes('tea');
  }
  return false;
}

function allowedSlotsFor(placement: TimetablePlacement, fallback: TimetableSlotKey): TimetableSlotKey[] {
  const blocks = parseFoodBlocks(placement);
  const allowed = TIMETABLE_SLOTS.filter((candidate) =>
    blocks.every((b) =>
      TIMETABLE_SLOTS.every(
        (other) =>
          !other.foodsPresent.some((f) => foodMatches(f, b.food)) ||
          Math.abs(candidate.hour - other.hour) >= b.hours
      )
    )
  ).map((s) => s.key);
  return allowed.length > 0 ? allowed : [fallback];
}

function buildPairGaps(placements: TimetablePlacement[]): Map<string, number> {
  const nameToKey = new Map(placements.map((p) => [p.brandName.toLowerCase(), p.brandKey]));
  const gaps = new Map<string, number>();
  for (const p of placements) {
    for (const r of p.rules) {
      if (!r.path.includes('<-[CONTAINS]-')) continue;
      const hMatch = r.rule.match(/≥\s*([\d.]+)h/i);
      const otherKey = nameToKey.get(r.path.split('<-[CONTAINS]-')[1]?.trim().toLowerCase() ?? '');
      const hours = hMatch ? Number(hMatch[1]) : 0;
      if (!otherKey || !(hours > 0)) continue;
      const pairKey = p.brandKey < otherKey ? `${p.brandKey}|${otherKey}` : `${otherKey}|${p.brandKey}`;
      gaps.set(pairKey, Math.max(gaps.get(pairKey) ?? 0, hours));
    }
  }
  return gaps;
}

interface BaseEntry {
  slot: TimetableSlotKey;
  placement: TimetablePlacement;
}

/** A night medicine stays a night medicine when its number changes. */
function changedDoseLabel(original: string, perDay: number | null): string {
  if (!perDay) return '';
  return /\b(?:bedtime|night)\b.*\bovernight\b/i.test(original) ? `${perDay} a day, bedtime + overnight` : `${perDay}×/day`;
}

function collectBaseEntries(
  timetable: TimetableResult,
  dosesByKey: DoseMap
): { entries: BaseEntry[]; changed: boolean } {
  const entries: BaseEntry[] = [];
  let changed = false;
  for (const slotDef of TIMETABLE_SLOTS) {
    for (const p of timetable.slots[slotDef.key] ?? []) {
      if (p.repeat) continue;
      const nextDose = dosesByKey[p.brandKey] ?? null;
      const origDose = p.dosesPerDay ?? null;
      if (nextDose !== origDose) changed = true;
      const doseLabel = nextDose === origDose ? p.dose : changedDoseLabel(p.dose, nextDose);
      entries.push({
        slot: slotDef.key,
        placement: { ...p, dosesPerDay: nextDose, dose: doseLabel },
      });
    }
  }
  return { entries, changed };
}

/** Rebuilds repeat placements and schedule totals when the user edits session doses. */
export function applyDoseOverridesToTimetable(
  timetable: TimetableResult | null,
  dosesByKey: DoseMap
): TimetableResult | null {
  if (!timetable || timetable.empty || !timetable.feasible) return timetable;
  const { entries, changed } = collectBaseEntries(timetable, dosesByKey);
  if (!changed) return timetable;

  const freshSlots = emptySlots();
  const allowedSlots = new Map<string, TimetableSlotKey[]>();
  for (const { slot, placement } of entries) {
    freshSlots[slot].push(placement);
    allowedSlots.set(placement.brandKey, allowedSlotsFor(placement, slot));
  }

  const pairGaps = buildPairGaps(entries.map((e) => e.placement));
  const unplacedDoses = spreadDoses({
    slots: freshSlots,
    slotDefs: TIMETABLE_SLOTS,
    allowedSlots,
    minGapHours: (a, b) => pairGaps.get(a < b ? `${a}|${b}` : `${b}|${a}`) ?? 0,
  });

  return { ...timetable, slots: freshSlots, unplacedDoses };
}
