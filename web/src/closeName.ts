// Decides whether a search result really resembles what was typed. Vector search always returns something, even for a
// medicine we do not have, and a wrong name offered as a match could be added to the cabinet by mistake.
import { normaliseQuery } from './nameNormalise';
import { normalizeBrandKey } from './trigram';
import type { BrandSummary } from './types';

const CLOSE_ENOUGH = 0.63;
const CLOSE_INGREDIENT = 0.75;
/** Stricter when the vector search did not agree. */
const CLOSE_ALONE = 0.65;

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      current.push(Math.min(swap, previous[j]! + 1, current[j - 1]! + 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}

/** 1 for equal, 0 for nothing in common. A part-typed name counts as equal to the start of the full one. */
export function likeness(typed: string, name: string): number {
  if (!typed || !name) return 0;
  if (name.startsWith(typed)) return 1;
  return 1 - editDistance(typed, name) / Math.max(typed.length, name.length);
}

const wordsOf = (text: string): string[] =>
  text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !/^\d+$/.test(w));

/** Best matches when the vector search found nothing close, such as a brand spelled by ear. */
export function closestByName(query: string, brands: readonly BrandSummary[], limit: number): BrandSummary[] {
  const words = wordsOf(normaliseQuery(query));
  const scoreOf = (b: BrandSummary) =>
    Math.max(0, ...words.flatMap((w) => wordsOf(b.name).map((n) => likeness(w, n))));
  return brands
    .map((brand) => ({ brand, score: scoreOf(brand) }))
    .filter((s) => s.score >= CLOSE_ALONE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.brand);
}

export function isCloseName(query: string, brand: BrandSummary): boolean {
  const typed = normaliseQuery(query);
  const key = normalizeBrandKey(typed);
  if (key.length < 3) return true;
  if (likeness(key, brand.key.slice(0, key.length)) >= CLOSE_ENOUGH) return true;
  const ingredients = brand.ingredients.flatMap((i) => wordsOf(i.name));
  return wordsOf(typed).some(
    (w) =>
      wordsOf(brand.name).some((n) => likeness(w, n) >= CLOSE_ENOUGH) ||
      // Drug names look alike ("nurofen", "naproxen"), so a match on the ingredient has to be nearer.
      ingredients.some((n) => likeness(w, n) >= CLOSE_INGREDIENT)
  );
}
