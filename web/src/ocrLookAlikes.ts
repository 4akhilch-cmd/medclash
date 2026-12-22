// Rates how easily a correctly read name could still be a different medicine with a nearly identical name.
import { levenshtein } from './ocrText';
import { sameNumbers, STRENGTH_CONFLICT_SCORE, type NameParts } from './ocrNameTokens';

/** One lost letter, suffix or digit away: the photo alone cannot rule the other name out. */
export const ONE_SLIP_AWAY = 0.95;
const MAX_LOOK_ALIKE = 0.9;

/** 5 inside 2.5, or 10 inside 100: one lost digit or decimal point turns `other` into `name`. */
function strengthsOneSlipApart(name: NameParts, other: NameParts): boolean {
  const da = name.numbers.join('').replace(/\./g, '');
  const db = other.numbers.join('').replace(/\./g, '');
  return da.length > 0 && db.length > da.length && db.includes(da);
}

type SuffixPlace = 'none' | 'inside' | 'end';

/** Finds a one or two letter variant marker (H, D, AV, MR) that `other` has and `name` lacks. */
function extraShortSuffix(name: NameParts, other: NameParts): SuffixPlace {
  const at = name.tokens.findIndex((t, i) => t !== other.tokens[i]);
  const index = at === -1 ? name.tokens.length : at;
  if (index === 0) return 'none';
  const extra = other.tokens[index];
  if (!extra || !/^[a-z]{1,2}$/.test(extra)) return 'none';
  const rest = other.tokens.slice(index + 1).join(' ');
  const tail = name.tokens.slice(index).join(' ');
  if (rest !== tail) return 'none';
  return index === name.tokens.length ? 'end' : 'inside';
}

/**
 * Score of `other` as the runner-up when `name` was read in full.
 * `tightlyPrinted` means the printed words touch, so nothing can be hidden between them.
 */
export function lookAlikeScore(name: NameParts, other: NameParts, tightlyPrinted: boolean): number {
  const suffix = extraShortSuffix(name, other);
  if (suffix === 'end') return ONE_SLIP_AWAY;
  if (suffix === 'inside') return tightlyPrinted ? MAX_LOOK_ALIKE : ONE_SLIP_AWAY;
  if (name.letters === other.letters) {
    const strengthUnread = name.numbers.length === 0 && other.numbers.length > 0;
    return strengthUnread || strengthsOneSlipApart(name, other) ? ONE_SLIP_AWAY : STRENGTH_CONFLICT_SCORE;
  }
  const slips = levenshtein(name.letters, other.letters);
  if (slips === 1 && sameNumbers(name, other)) return ONE_SLIP_AWAY;
  const similarity = 1 - slips / Math.max(name.letters.length, other.letters.length, 1);
  return Math.min(similarity, sameNumbers(name, other) ? MAX_LOOK_ALIKE : STRENGTH_CONFLICT_SCORE);
}
