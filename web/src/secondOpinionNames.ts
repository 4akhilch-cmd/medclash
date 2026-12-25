// Matches a name written by the model to an item in the cabinet and formats clean brand names for AI prompts.
import { normaliseQuery } from './nameNormalise';

export interface CabinetItem {
  /** Namespaced key: "b:dolo650" for a medicine, "f:dairy" for a food. */
  key: string;
  name: string;
}

export interface AiBrandInput {
  name: string;
  ingredients?: readonly { name: string; mg?: number | null }[];
}

const MIN_PARTIAL_CHARS = 4;
const SHORT_NAME_CHARS = 8;
const MAX_AI_NAME_CHARS = 80;

/** Units and dose forms the model may add to a brand name. */
const UNITS_AND_FORMS = /(?<=\d)\s*(?:mg|mcg|ml)\b|\b(?:tablets?|capsules?|syrup)\b/g;
const TRAILING_STRENGTH = /\s+\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)*(?:\s*(?:mg|mcg|ug|µg|g|ml|iu|%))?$/i;
const TRAILING_PAREN = /\s*\([^)]*\)\s*$/;

export function plainName(name: string): string {
  return normaliseQuery(name).toLowerCase().replace(UNITS_AND_FORMS, '').replace(/[^a-z0-9]/g, '');
}

/** Strips a trailing parenthetical hint and bare strength suffix for matching clean AI names to recordings. */
export function stripAiBrandHint(name: string): string {
  const noParen = name.replace(TRAILING_PAREN, '').trim();
  const base = noParen.replace(TRAILING_STRENGTH, '').trim();
  return (base || noParen).toLowerCase();
}

function cleanIngredientList(
  base: string,
  ingredients: readonly { name: string }[] | undefined
): string[] {
  if (!ingredients || ingredients.length === 0) return [];
  const baseLower = base.toLowerCase();
  const out: string[] = [];
  for (const ing of ingredients) {
    const clean = ing.name.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
    if (!clean || out.includes(clean)) continue;
    if (baseLower.includes(clean)) continue;
    out.push(clean);
  }
  return out;
}

function formatOneBrandForAi(base: string, ingredients: readonly { name: string }[] | undefined): string {
  const ings = cleanIngredientList(base, ingredients);
  if (ings.length === 0) return base.slice(0, MAX_AI_NAME_CHARS).trim();
  for (let count = ings.length; count >= 1; count -= 1) {
    const candidate = `${base} (${ings.slice(0, count).join(', ')})`;
    if (candidate.length <= MAX_AI_NAME_CHARS) return candidate;
  }
  return base.slice(0, MAX_AI_NAME_CHARS).trim();
}

/** Formats cabinet medicines as clean names like "Ozempic (semaglutide)" instead of "Ozempic 1" for Gemini. */
export function formatBrandsForAi(brands: readonly AiBrandInput[]): string[] {
  const stripped = brands.map((b) => b.name.replace(TRAILING_STRENGTH, '').trim() || b.name.trim());
  const counts = new Map<string, number>();
  for (const s of stripped) {
    const key = s.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return brands.map((b, i) => {
    const s = stripped[i]!;
    const base = (counts.get(s.toLowerCase()) ?? 0) > 1 ? b.name.trim() : s;
    return formatOneBrandForAi(base, b.ingredients);
  });
}

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const substitution = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      row.push(Math.min(substitution, (previous[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1));
    }
    previous = row;
  }
  return previous[b.length] ?? 0;
}

const digitsOf = (s: string) => s.replace(/\D/g, '');
const lettersOf = (s: string) => s.replace(/\d/g, '');

/** Two different strengths ("Dolo 500" and "Dolo 650") are never treated as a spelling variant. */
function strengthsConflict(a: string, b: string): boolean {
  const [x, y] = [digitsOf(a), digitsOf(b)];
  return x !== '' && y !== '' && x !== y;
}

function isPartial(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return lettersOf(short).length >= MIN_PARTIAL_CHARS && long.includes(short);
}

function isMisspelling(a: string, b: string): boolean {
  const [x, y] = [lettersOf(a), lettersOf(b)];
  const shorter = Math.min(x.length, y.length);
  if (shorter <= MIN_PARTIAL_CHARS) return false;
  return editDistance(x, y) <= (shorter < SHORT_NAME_CHARS ? 1 : 2);
}

const MATCHERS = [(a: string, b: string) => a === b, isPartial, isMisspelling];

function matchPlain(wanted: string, items: CabinetItem[]): string | null {
  if (!wanted) return null;
  for (const matches of MATCHERS) {
    const hits = items.filter((item) => {
      const have = plainName(item.name);
      return !strengthsConflict(wanted, have) && matches(wanted, have);
    });
    if (hits.length === 1) return hits[0]?.key ?? null;
    if (hits.length > 1) return null;
  }
  return null;
}

/** Key of the single cabinet item the name refers to; null when nothing, or more than one item, fits. */
export function resolveItem(name: string, items: CabinetItem[]): string | null {
  const direct = matchPlain(plainName(name), items);
  if (direct) return direct;
  const stripped = name.replace(TRAILING_PAREN, '').trim();
  return stripped && stripped !== name ? matchPlain(plainName(stripped), items) : null;
}
