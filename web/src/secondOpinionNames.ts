// Matches a name written by the model to an item in the cabinet, tolerating spelling and spacing differences.
import { normaliseQuery } from './nameNormalise';

export interface CabinetItem {
  /** Namespaced key: "b:dolo650" for a medicine, "f:dairy" for a food. */
  key: string;
  name: string;
}

const MIN_PARTIAL_CHARS = 4;
const SHORT_NAME_CHARS = 8;

/** Units and dose forms the model may add to a brand name. */
const UNITS_AND_FORMS = /(?<=\d)\s*(?:mg|mcg|ml)\b|\b(?:tablets?|capsules?|syrup)\b/g;

export function plainName(name: string): string {
  return normaliseQuery(name).toLowerCase().replace(UNITS_AND_FORMS, '').replace(/[^a-z0-9]/g, '');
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

/** Key of the single cabinet item the name refers to; null when nothing, or more than one item, fits. */
export function resolveItem(name: string, items: CabinetItem[]): string | null {
  const wanted = plainName(name);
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
