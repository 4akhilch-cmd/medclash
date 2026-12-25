// Pure container shape, palette, label text, and strength helpers for SVG medicine art.
import { strengthText } from '../strength';
import type { BrandSummary, CountryCode } from '../types';

export type ContainerType = 'bottle' | 'flask' | 'box' | 'jar' | 'strip';

export interface MedPalette {
  main: string;
  dark: string;
}

export const CONTAINER_TOP_Y: Record<ContainerType, number> = {
  bottle: 195,
  flask: 176,
  strip: 198,
  box: 262,
  jar: 252,
};

const PALETTES: readonly MedPalette[] = [
  { main: '#C3282F', dark: '#8F151B' },
  { main: '#12784B', dark: '#0A5133' },
  { main: '#F7B52C', dark: '#A66B00' },
  { main: '#1D5F86', dark: '#123F5A' },
  { main: '#D95A2B', dark: '#963410' },
  { main: '#6E3B7B', dark: '#492254' },
];

const RATIO_DOSE_RE = /\b\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)+(?:\s*(?:mg|mcg|ml|g|iu))?\b/gi;
const DOSE_RE = /\b\d+(?:\.\d+)?(?:\s*(?:mg|mcg|ml|g|iu))?\b/gi;
const NOISE_RE =
  /\b(extra|regular|maximum|ultra|low\s*dose|severe|strength|cold\s*[&+]\s*flu|otc|xr|er|sr|cr|plus|ns|liqui-?gels?|softgels?|gelcaps?|caplets?|tablets?|capsules?|chewables?|nighttime|sleep[- ]?aid)\b/gi;

function hashName(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic apothecary colour from the medicine name (never copies brand trade dress). */
export function pickPalette(name: string): MedPalette {
  return PALETTES[hashName(name.trim().toLowerCase()) % PALETTES.length]!;
}

/** Assigns distinct colours across one shelf so neighbouring packs never collide. */
export function assignShelfPalettes(names: readonly string[]): MedPalette[] {
  const chosenIdx: number[] = [];
  const used = new Set<number>();
  for (const name of names) {
    let idx = hashName(name.trim().toLowerCase()) % PALETTES.length;
    const prev = chosenIdx[chosenIdx.length - 1];
    const avoidUsed = used.size < PALETTES.length;
    for (let step = 0; step < PALETTES.length; step++) {
      const candidate = (idx + step) % PALETTES.length;
      if (candidate !== prev && (!avoidUsed || !used.has(candidate))) {
        idx = candidate;
        break;
      }
    }
    chosenIdx.push(idx);
    used.add(idx);
  }
  return chosenIdx.map((i) => PALETTES[i]!);
}

/** Picks container shape from the medicine's real form and country pack. */
export function pickContainer(
  brand: Pick<BrandSummary, 'name' | 'form' | 'ingredients'>,
  country: CountryCode
): ContainerType {
  const form = (brand.form || '').toLowerCase();
  const name = brand.name.toLowerCase();
  const hasCalcium = brand.ingredients.some((i) => /calcium\s*carbonate/i.test(i.name));

  if (/syrup|liquid|elixir|suspension|solution|drops|liquicap/.test(form) || (!form && /\b(nyquil|dayquil|syrup|elixir)\b/.test(name))) {
    return 'flask';
  }
  if (/chew|antacid|lozenge|gummy/.test(form) || hasCalcium || /\b(tums|rolaids)\b/.test(name)) {
    return 'jar';
  }
  if (country === 'in') return 'strip';
  if (/packet|powder|sachet|patch|inhaler/.test(form) || /\bsynthroid\b/.test(name)) return 'box';
  if (/caplet|capsule|gelcap|softgel/.test(form)) return 'bottle';
  return hashName(name) % 3 === 0 ? 'box' : 'bottle';
}

/** Shortens a long brand name cleanly for the container label without dangling slashes or broken words. */
export function labelName(fullName: string): string {
  const cleaned = fullName
    .replace(RATIO_DOSE_RE, '')
    .replace(DOSE_RE, '')
    .replace(NOISE_RE, '')
    .replace(/\s*[/\\]\s*/g, ' ')
    .replace(/^[\s\-–,&]+|[\s\-–,&]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned.length >= 3 ? cleaned : fullName.replace(/\s*[/\\]\s*/g, ' ').trim();
  const words = base.split(' ').filter(Boolean);
  // "A to Z", not "A to": a tiny second word needs the one after it.
  const keep = (words[1]?.length ?? 9) <= 2 ? 3 : 2;
  const compact = words.slice(0, keep).join(' ');
  if (compact.length <= 13) return compact;
  const first = words[0] ?? compact;
  if (first.length >= 5 && first.length <= 13) return first;
  return `${compact.slice(0, 12).trimEnd()}…`;
}

/** Scales label font size so the text fits cleanly inside its container label width. */
export function labelFontSize(text: string, max: number, labelW = 124): number {
  const safeW = Math.max(48, labelW - 20);
  const byWidth = Math.floor(safeW / (Math.max(1, text.length) * 0.6));
  return Math.max(11, Math.min(max, byWidth));
}

function normIngredientKey(name: string): string {
  const low = name.trim().toLowerCase();
  if (low.startsWith('acetaminophen') || low.startsWith('paracetamol')) return 'paracetamol';
  return low.replace(/[^a-z0-9]/g, '');
}

/** Single-ingredient packs show their strength; multi-ingredient packs show only the active warning's strength. */
export function primaryStrength(
  brand: Pick<BrandSummary, 'ingredients'>,
  focusIngredients: readonly string[] = []
): string {
  const dosed = brand.ingredients.filter((i): i is { name: string; mg: number } => i.mg !== null && i.mg > 0);
  if (dosed.length === 0) return '';
  if (brand.ingredients.length === 1) return strengthText(dosed[0]!);
  if (focusIngredients.length === 0) return '';
  const focus = new Set(focusIngredients.map(normIngredientKey));
  const matches = dosed.filter((i) => focus.has(normIngredientKey(i.name)));
  return matches.length === 1 ? strengthText(matches[0]!) : '';
}
