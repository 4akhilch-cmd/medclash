// Splits printed words and brand names into comparable letter and number tokens, and scores how alike two names are.
import { levenshtein, normalizeOcrToken } from './ocrText';
import type { OcrReading } from './ocrTypes';

export interface ReadToken {
  text: string;
  /** Index into the reading's word list. */
  word: number;
  line: number;
  confidence: number;
}

export interface NameParts {
  tokens: string[];
  letters: string;
  numbers: string[];
}

const UNITS = new Set(['mg', 'mcg', 'g']);

export function isNumber(token: string): boolean {
  return /^\d/.test(token);
}

export function isUnit(token: string): boolean {
  return UNITS.has(token);
}

/** "DOLO-650mg" becomes ["dolo", "650", "mg"]; decimals such as 2.5 stay whole. */
function splitTokens(text: string): string[] {
  return text
    .split(/[^A-Za-z0-9.|]+/)
    .map((part) => (/^[A-Za-z]+[\d.]+(mg|mcg)?$/i.test(part) ? part : normalizeOcrToken(part)))
    .flatMap((part) => part.toLowerCase().match(/[a-z]+|\d+(?:\.\d+)?/g) ?? []);
}

export function toNameParts(tokens: string[]): NameParts {
  return {
    tokens,
    letters: tokens.filter((t) => !isNumber(t)).join(''),
    numbers: tokens.filter(isNumber),
  };
}

export function brandNameParts(name: string): NameParts {
  return toNameParts(splitTokens(name).filter((t) => !isUnit(t)));
}

export function readingTokens(reading: OcrReading): ReadToken[] {
  return reading.words.flatMap((w, word) =>
    splitTokens(w.text).map((text) => ({ text, word, line: w.line, confidence: w.confidence }))
  );
}

export function sameNumbers(a: NameParts, b: NameParts): boolean {
  return a.numbers.join('/') === b.numbers.join('/');
}

/** A different printed strength is a different medicine, however alike the letters are. */
export const STRENGTH_CONFLICT_SCORE = 0.6;
/** Best score for a name that is close but not fully read. */
const NEAR_NAME_CAP = 0.95;

/** 1 only when every letter and number matches; never above 0.95 otherwise. */
export function nameSimilarity(read: NameParts, brand: NameParts): number {
  const numbersMatch = sameNumbers(read, brand);
  if (numbersMatch && read.letters === brand.letters) return 1;
  const a = read.tokens.join('');
  const b = brand.tokens.join('');
  const similarity = 1 - levenshtein(a, b) / Math.max(a.length, b.length, 1);
  const conflict = !numbersMatch && read.numbers.length > 0 && brand.numbers.length > 0;
  return Math.min(similarity, conflict ? STRENGTH_CONFLICT_SCORE : NEAR_NAME_CAP);
}
