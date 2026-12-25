// Pure data model for C's segmented dose strip: 1 chip per dose (grouped above 12), crossing index, and limit pin geometry.
import type { DailyDoseFact } from './doseFacts';
import { labelName } from './components/medicineArtModel';

export interface DoseTerm {
  brand: string;
  mg: number;
  count: number;
  totalMg: number;
}

export type ChipState = 'ok' | 'crossing' | 'over';

export interface DoseChip {
  key: string;
  brandIndex: 0 | 1;
  mg: number;
  unitMg: number;
  dosesInChip: number;
  label: string;
  state: ChipState;
  /** Percentage (0..100) of this chip that stays within the adult limit; the remainder renders in red. */
  safePct: number;
}

export interface DoseStripModel {
  chips: DoseChip[];
  terms: DoseTerm[];
  totalDoses: number;
  grouped: boolean;
  crossingDose: number | null;
  limitPct: number;
  remainderMg: number;
}

const MAX_VISIBLE_CHIPS = 12;
const SINGLE_TERM_RE = /([\d,]+(?:\.\d+)?)\s*mg\s*[×x]\s*(\d+)/i;

function toNum(raw: string): number {
  return Number(raw.replace(/,/g, ''));
}

function fmtChipMg(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

function parseTerms(breakdown: string | undefined, brands: readonly string[]): DoseTerm[] {
  if (!breakdown) return [];
  const parts = breakdown.split('+');
  const out: DoseTerm[] = [];
  parts.forEach((part, idx) => {
    const m = part.match(SINGLE_TERM_RE);
    if (!m) return;
    const mg = toNum(m[1]!);
    const count = Number(m[2]!);
    if (!(mg > 0) || !(count > 0)) return;
    const brand = brands[idx] ? labelName(brands[idx]!) : '';
    out.push({ brand, mg, count, totalMg: Math.round(mg * count * 100) / 100 });
  });
  return out;
}

function findCrossingDose(terms: readonly DoseTerm[], limitMg: number): number | null {
  let running = 0;
  let index = 0;
  for (const term of terms) {
    for (let i = 0; i < term.count; i++) {
      index += 1;
      running += term.mg;
      if (running > limitMg) return index;
    }
  }
  return null;
}

function pickGroupSize(terms: readonly DoseTerm[]): number {
  const counts = terms.map((t) => t.count);
  let size = 1;
  while (counts.reduce((sum, c) => sum + Math.ceil(c / size), 0) > MAX_VISIBLE_CHIPS) {
    size += 1;
  }
  return size;
}

function classifyChip(prev: number, next: number, limitMg: number): { state: ChipState; safePct: number } {
  if (next <= limitMg) return { state: 'ok', safePct: 100 };
  if (prev < limitMg) {
    const safePct = Math.round(((limitMg - prev) / (next - prev)) * 1000) / 10;
    return { state: 'crossing', safePct };
  }
  if (prev === limitMg) return { state: 'crossing', safePct: 0 };
  return { state: 'over', safePct: 0 };
}

function buildGroupedChips(terms: readonly DoseTerm[], groupSize: number, limitMg: number): DoseChip[] {
  const chips: DoseChip[] = [];
  let running = 0;
  terms.forEach((term, tIdx) => {
    const brandIndex: 0 | 1 = tIdx === 0 ? 0 : 1;
    let remaining = term.count;
    let chunkIndex = 0;
    while (remaining > 0) {
      const dosesInChip = Math.min(groupSize, remaining);
      remaining -= dosesInChip;
      chunkIndex += 1;
      const mg = Math.round(term.mg * dosesInChip * 100) / 100;
      const prev = running;
      running += mg;
      const { state, safePct } = classifyChip(prev, running, limitMg);
      const unitText = fmtChipMg(term.mg);
      chips.push({
        key: `${brandIndex}-${chunkIndex}`,
        brandIndex,
        mg,
        unitMg: term.mg,
        dosesInChip,
        label: dosesInChip === 1 ? unitText : `${dosesInChip}×${unitText}`,
        state,
        safePct,
      });
    }
  });
  return chips;
}

function buildFallbackStrip(fact: DailyDoseFact): DoseStripModel {
  const { state, safePct } = classifyChip(0, fact.totalMg, fact.limitMg);
  const remainderMg = fact.totalMg < fact.limitMg ? Math.min(fact.limitMg - fact.totalMg, fact.totalMg * 1.5) : 0;
  const limitPct = fact.totalMg >= fact.limitMg ? Math.round((fact.limitMg / fact.totalMg) * 10000) / 100 : 100;
  return {
    chips: [
      {
        key: '0-1',
        brandIndex: 0,
        mg: fact.totalMg,
        unitMg: fact.totalMg,
        dosesInChip: 1,
        label: fmtChipMg(fact.totalMg),
        state,
        safePct,
      },
    ],
    terms: [],
    totalDoses: 1,
    grouped: false,
    crossingDose: fact.isOver ? 1 : null,
    limitPct,
    remainderMg,
  };
}

/** Builds C's dose strip geometry from a daily dose fact and the two brand names. */
export function buildDoseStripModel(fact: DailyDoseFact, brands: readonly string[]): DoseStripModel {
  const terms = parseTerms(fact.breakdown, brands);
  if (terms.length === 0) return buildFallbackStrip(fact);

  const totalDoses = terms.reduce((sum, t) => sum + t.count, 0);
  const groupSize = pickGroupSize(terms);
  const chips = buildGroupedChips(terms, groupSize, fact.limitMg);
  const sumMg = chips.reduce((sum, c) => sum + c.mg, 0);
  const crossingDose = findCrossingDose(terms, fact.limitMg);

  const rawRem = Math.max(0, fact.limitMg - sumMg);
  const remainderMg = rawRem > 0 ? Math.min(rawRem, sumMg * 1.5) : 0;
  const limitPct = sumMg >= fact.limitMg ? Math.round((fact.limitMg / sumMg) * 10000) / 100 : 100;

  return {
    chips,
    terms,
    totalDoses,
    grouped: groupSize > 1,
    crossingDose,
    limitPct,
    remainderMg,
  };
}
