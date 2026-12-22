// Reads the dose numbers out of a duplicate-ingredient clash so the card can lead with them.
import type { ClashItem } from './types';

export interface DailyDoseFact {
  kind: 'daily';
  ingredient: string;
  totalMg: number;
  limitMg: number;
  overMg: number;
  isOver: boolean;
  /** Real daily addition shown to the user, e.g. "650 mg × 4 + 500 mg × 3". */
  breakdown?: string;
}

export interface CombinedDoseFact {
  kind: 'combined';
  ingredient: string;
  totalMg: number;
  limitMg: number | null;
}

export type DoseFact = DailyDoseFact | CombinedDoseFact;

const NUM = String.raw`([\d,]+(?:\.\d+)?)`;
const DAILY = new RegExp(`^${NUM} mg/day of (.+?) at the current doses .*?adult max of ${NUM} mg/day`);
const BREAKDOWN = new RegExp(`\\((${NUM} mg [×x] ${NUM} \\+ ${NUM} mg [×x] ${NUM})\\)`);
const COMBINED = new RegExp(`= ${NUM} mg per combined dose(?:; adult limit: ${NUM} mg/day| \\(adult max ${NUM} mg/day\\))?`);

function toMg(text: string): number {
  return Number(text.replace(/,/g, ''));
}

function ingredientName(clash: ClashItem): string {
  for (const step of clash.path) {
    if ('label' in step && step.label === 'Ingredient') return step.name;
  }
  return '';
}

function dailyFact(match: RegExpMatchArray, detail: string): DailyDoseFact | null {
  const totalMg = toMg(match[1] ?? '');
  const limitMg = toMg(match[3] ?? '');
  if (!(totalMg > 0) || !(limitMg > 0)) return null;
  const overMg = Math.max(0, totalMg - limitMg);
  const breakdown = detail.match(BREAKDOWN)?.[1];
  const fact: DailyDoseFact = { kind: 'daily', ingredient: match[2] ?? '', totalMg, limitMg, overMg, isOver: overMg > 0 };
  if (breakdown) fact.breakdown = breakdown;
  return fact;
}

/** The dose numbers stated in the clash detail, or null when the clash carries none. */
export function parseDoseFact(clash: ClashItem): DoseFact | null {
  if (clash.type !== 'duplicate_ingredient') return null;
  const daily = clash.detail.match(DAILY);
  if (daily) return dailyFact(daily, clash.detail);
  const combined = clash.detail.match(COMBINED);
  const totalMg = toMg(combined?.[1] ?? '');
  if (!combined || !(totalMg > 0)) return null;
  const limit = combined[2] ?? combined[3];
  const limitMg = limit ? toMg(limit) : null;
  return { kind: 'combined', ingredient: ingredientName(clash), totalMg, limitMg };
}

/** Bar geometry in percent: the longer of total and limit fills the track. */
export function doseBar(fact: DailyDoseFact): { fillPct: number; limitPct: number } {
  const scale = Math.max(fact.totalMg, fact.limitMg);
  const pct = (mg: number) => Math.round((mg / scale) * 1000) / 10;
  return { fillPct: pct(fact.totalMg), limitPct: pct(fact.limitMg) };
}
