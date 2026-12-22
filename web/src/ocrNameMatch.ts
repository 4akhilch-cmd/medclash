// Finds where each catalogue name is printed in one reading and how completely it was read.
import { PACKAGING_STOPWORDS } from './ocrText';
import {
  brandNameParts, isNumber, isUnit, nameSimilarity, readingTokens, STRENGTH_CONFLICT_SCORE, toNameParts,
  type NameParts, type ReadToken,
} from './ocrNameTokens';
import type { OcrReading } from './ocrTypes';
import type { BrandSummary } from './types';

export interface CatalogueName {
  brand: BrandSummary;
  parts: NameParts;
}

export interface Catalogue {
  names: CatalogueName[];
  /** Words that follow a first name in the catalogue (Plus, Forte, Cold, H): they mark a different product. */
  variantWords: Set<string>;
}

export interface NameHit {
  entry: CatalogueName;
  score: number;
  /** Indexes of the printed words that carry the name. */
  words: number[];
}

const PACK_WORDS = new Set([
  'tablet', 'tablets', 'tab', 'tabs', 'caplet', 'caplets', 'capsule', 'capsules', 'cap', 'caps',
  'ip', 'bp', 'usp', 'x', 's', 'strip', 'rx', 'er', 'mg', 'mcg', 'g',
]);
/** The name is complete but the next printed word belongs to another product in the range. */
const VARIANT_FOLLOWS_SCORE = 0.9;
export const MIN_NAME_SCORE = 0.72;
/** Words below this Tesseract confidence are background noise rather than legible print. */
const MIN_TOKEN_CONFIDENCE = 40;
/** Very short brand names (< 4 letters, no strength) need clear exact print to avoid matching stray letters. */
const SHORT_BRAND_MIN_CONF = 65;

export function buildCatalogue(brands: BrandSummary[]): Catalogue {
  const names = brands.map((brand) => ({ brand, parts: brandNameParts(brand.name) }));
  const later = names.flatMap((n) => n.parts.tokens.slice(1));
  return { names, variantWords: new Set(later.filter((t) => !isNumber(t) && !PACK_WORDS.has(t))) };
}

interface ReadingIndex {
  tokens: ReadToken[];
  variantWords: Set<string>;
  /** Distinct "<number> mg" strengths printed anywhere in this reading. */
  strengths: ReadToken[];
}

function printedStrengths(tokens: ReadToken[]): ReadToken[] {
  const found = tokens.filter((t, i) => isNumber(t.text) && isUnit(tokens[i + 1]?.text ?? ''));
  return [...new Map(found.map((t) => [t.text, t])).values()];
}

function isMarkerWord(token: string, entry: CatalogueName, variantWords: Set<string>): boolean {
  if (PACK_WORDS.has(token)) return false;
  if (entry.brand.ingredients.some((i) => i.name.toLowerCase().includes(token) && token.length > 3)) return false;
  return token.length <= 2 || variantWords.has(token);
}

/** True when the word printed right after the name says this is a different variant (H, Plus, a second strength). */
function variantFollows(index: ReadingIndex, end: number, entry: CatalogueName): boolean {
  const { tokens, variantWords } = index;
  const line = tokens[end - 1]!.line;
  const rest = tokens.slice(end, end + 3).filter((t) => t.line === line).map((t) => t.text);
  if (isUnit(rest[0] ?? '')) rest.shift();
  const next = rest[0];
  if (!next) return false;
  if (isNumber(next)) return !PACK_WORDS.has(rest[1] ?? '');
  return isMarkerWord(next, entry, variantWords);
}

/** "S-Numlo" is not "Numlo": a one-letter prefix printed in the same word changes the medicine. */
function prefixPrecedes(tokens: ReadToken[], start: number): boolean {
  const before = tokens[start - 1];
  return Boolean(before && before.word === tokens[start]!.word && !isNumber(before.text));
}

interface Span {
  score: number;
  start: number;
  end: number;
}

function spanConfidence(tokens: ReadToken[], start: number, end: number): number {
  let min = 100;
  for (let i = start; i < end; i++) min = Math.min(min, tokens[i]!.confidence);
  return min;
}

function scoreSpan(index: ReadingIndex, start: number, end: number, entry: CatalogueName): Span {
  const conf = spanConfidence(index.tokens, start, end);
  if (conf < MIN_TOKEN_CONFIDENCE) return { score: 0, start, end };
  const read = toNameParts(index.tokens.slice(start, end).map((t) => t.text));
  const similarity = nameSimilarity(read, entry.parts);
  const shortBrand = entry.parts.letters.length < 4 && entry.parts.numbers.length === 0;
  if (shortBrand && (similarity < 1 || conf < SHORT_BRAND_MIN_CONF)) {
    return { score: 0, start, end };
  }
  if (similarity < 1 && read.tokens.length === 1 && (read.letters.length < 4 || PACKAGING_STOPWORDS.has(read.tokens[0]!))) {
    return { score: 0, start, end };
  }
  const doubtful =
    similarity === 1 && (prefixPrecedes(index.tokens, start) || variantFollows(index, end, entry));
  return { score: doubtful ? VARIANT_FOLLOWS_SCORE : similarity, start, end };
}

function bestSpan(index: ReadingIndex, entry: CatalogueName): Span {
  const { tokens } = index;
  const size = entry.parts.tokens.length;
  let best: Span = { score: 0, start: 0, end: 0 };
  for (let start = 0; start < tokens.length; start++) {
    for (let end = start + Math.max(1, size - 1); end <= start + size + 1; end++) {
      if (end > tokens.length || tokens[end - 1]!.line !== tokens[start]!.line) break;
      const span = scoreSpan(index, start, end, entry);
      if (span.score > best.score) best = span;
    }
  }
  return best;
}

/** The name is on one line and its strength on another: accept it only if one single strength is printed. */
function withDetachedStrength(index: ReadingIndex, span: Span, entry: CatalogueName): NameHit | null {
  const { parts } = entry;
  const strength = index.strengths[0];
  if (index.strengths.length !== 1 || !strength || parts.numbers.length !== 1) return null;
  const printed = index.tokens.slice(span.start, span.end);
  if (printed.some((t) => isNumber(t.text)) || toNameParts(printed.map((t) => t.text)).letters !== parts.letters) return null;
  if (variantFollows(index, span.end, entry) || prefixPrecedes(index.tokens, span.start)) return null;
  const score = strength.text === parts.numbers[0] ? 1 : STRENGTH_CONFLICT_SCORE;
  return { entry, score, words: [...new Set([...printed.map((t) => t.word), strength.word])] };
}

function toHit(index: ReadingIndex, entry: CatalogueName): NameHit {
  const span = bestSpan(index, entry);
  const attached = [...new Set(index.tokens.slice(span.start, span.end).map((t) => t.word))];
  return withDetachedStrength(index, span, entry) ?? { entry, score: span.score, words: attached };
}

/** Names worth comparing: the vector-search shortlist plus every name that starts like a printed word. */
function shortlist(tokens: ReadToken[], catalogue: Catalogue, searched: Set<string>): CatalogueName[] {
  const starts = new Set(tokens.map((t) => t.text.slice(0, 2)));
  return catalogue.names.filter(
    ({ brand, parts }) => searched.has(brand.key) || starts.has((parts.tokens[0] ?? '').slice(0, 2))
  );
}

/** Every catalogue name that is plausibly printed in this reading, best and longest first. */
export function findNames(reading: OcrReading, catalogue: Catalogue, searched: Set<string>): NameHit[] {
  const tokens = readingTokens(reading);
  if (tokens.length === 0) return [];
  const index: ReadingIndex = {
    tokens,
    variantWords: catalogue.variantWords,
    strengths: printedStrengths(tokens),
  };
  return shortlist(tokens, catalogue, searched)
    .map((entry) => toHit(index, entry))
    .filter((hit) => hit.score >= MIN_NAME_SCORE && hit.words.length > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.entry.parts.tokens.length - a.entry.parts.tokens.length ||
        (b.entry.brand.popular ?? 0) - (a.entry.brand.popular ?? 0)
    );
}
