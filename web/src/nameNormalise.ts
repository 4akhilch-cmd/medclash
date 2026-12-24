/**
 * Rewrite a spoken or non-Latin medicine name into catalogue-style Latin text before search.
 * Mirror of `data/medclash/name_normalise.py`; it never decides a match, it only prepares the query.
 *
 * - Spoken numbers: "dolo six fifty" -> "dolo 650".
 * - Abbreviations: "tylenol xs" -> "tylenol extra strength".
 * - Devanagari and Telugu letters -> a simple Latin phonetic spelling.
 */

const ABBREVIATIONS: Record<string, string> = { xs: 'extra strength', vit: 'vitamin' };

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const SCALES: Record<string, number> = { hundred: 100, thousand: 1000 };
const MAX_SINGLE_DIGIT = 9;
const HUNDRED = 100;
/** A lone "one" is almost always the word ("One A Day"), not a strength. */
const LONE_WORD_KEEP = new Set(['one']);
const TELUGU_SHIFT = 0x300;
const TELUGU_FIRST = 0x0c01;
const TELUGU_LAST = 0x0c4d;
const INDIC_FIRST = 0x0900;
const INDIC_LAST = 0x097f;
const DIGIT_ZEROES = [0x0966, 0x0c66];

const CONSONANT_KEYS = 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह';
const CONSONANT_VALUES = [
  'k', 'kh', 'g', 'gh', 'ng', 'ch', 'chh', 'j', 'jh', 'ny', 't', 'th', 'd', 'dh', 'n', 't', 'th', 'd', 'dh', 'n',
  'p', 'ph', 'b', 'bh', 'm', 'y', 'r', 'l', 'v', 'sh', 'sh', 's', 'h',
];
const CONSONANTS = new Map<string, string>([...CONSONANT_KEYS].map((c, i) => [c, CONSONANT_VALUES[i] ?? '']));
const MATRAS: Record<string, string> = {
  'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॆ': 'e', 'ॊ': 'o',
};
const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऎ': 'e', 'ऒ': 'o',
};
const NASALS: Record<string, string> = { 'ं': 'n', 'ँ': 'n' };
const VIRAMA = '्';

function toDevanagari(ch: string): string {
  const cp = ch.codePointAt(0) ?? 0;
  if (cp >= TELUGU_FIRST && cp <= TELUGU_LAST) return String.fromCodePoint(cp - TELUGU_SHIFT);
  for (const zero of DIGIT_ZEROES) {
    if (cp >= zero && cp < zero + 10) return String(cp - zero);
  }
  return ch;
}

function isIndic(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  return cp >= INDIC_FIRST && cp <= INDIC_LAST;
}

/** Phonetic Latin spelling of Devanagari/Telugu text; other characters pass through. */
export function transliterateIndic(text: string): string {
  const chars = [...text].map(toDevanagari);
  let out = '';
  chars.forEach((ch, i) => {
    const next = chars[i + 1] ?? '';
    const consonant = CONSONANTS.get(ch);
    if (consonant !== undefined) {
      out += consonant;
      const joined = next in MATRAS || next === VIRAMA;
      const wordEnd = next === '' || !isIndic(next);
      if (!joined && !wordEnd) out += 'a'; // inherent vowel, dropped at the end of a word
    } else if (ch in MATRAS) out += MATRAS[ch];
    else if (ch in VOWELS) out += VOWELS[ch];
    else if (ch in NASALS) out += NASALS[ch];
    else if (ch !== VIRAMA) out += ch;
  });
  return out;
}

function groupValue(words: string[]): number | null {
  let total = 0;
  let current = 0;
  for (const w of words) {
    const unit = UNITS[w];
    const ten = TENS[w];
    const scale = SCALES[w];
    if (unit !== undefined) current += unit;
    else if (ten !== undefined) current += ten;
    else if (scale !== undefined) {
      current = Math.max(current, 1) * scale;
      if (scale >= 1000) {
        total += current;
        current = 0;
      }
    } else return null;
  }
  return total + current;
}

/** Convert spoken number words to an integer: 'six fifty' -> 650, 'six five zero' -> 650. */
export function spokenNumber(words: string[]): number | null {
  const values = words.map((w) => UNITS[w]);
  if (words.length > 1 && values.every((v) => v !== undefined && v <= MAX_SINGLE_DIGIT)) {
    return Number(values.join(''));
  }
  const [a, b, c] = words;
  if (words.length === 2 && a !== undefined && b !== undefined) {
    const first = UNITS[a];
    const second = TENS[b];
    if (first !== undefined && first <= MAX_SINGLE_DIGIT && second !== undefined) return first * HUNDRED + second;
  }
  if (words.length === 3 && a !== undefined && b !== undefined && c !== undefined) {
    const [first, second, third] = [UNITS[a], TENS[b], UNITS[c]];
    if (first !== undefined && second !== undefined && third !== undefined) return first * HUNDRED + second + third;
  }
  return groupValue(words);
}

function isNumberWord(word: string): boolean {
  return word in UNITS || word in TENS || word in SCALES;
}

/** Replace each run of spoken number words with its digits. */
export function replaceNumberWords(text: string): string {
  const tokens = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    let j = i;
    while (j < tokens.length && isNumberWord((tokens[j] ?? '').toLowerCase())) j++;
    const words = tokens.slice(i, j).map((t) => t.toLowerCase());
    const lone = words.length === 1 && LONE_WORD_KEEP.has(words[0] ?? '');
    const value = j === i || lone ? null : spokenNumber(words);
    if (value === null) {
      out.push(tokens[i] ?? '');
      i += 1;
    } else {
      out.push(String(value));
      i = j;
    }
  }
  return out.join(' ');
}

/** Expand whole-word abbreviations such as 'xs' -> 'extra strength'. */
export function expandAbbreviations(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => ABBREVIATIONS[t.toLowerCase()] ?? t)
    .join(' ');
}

/** Spoken/Indic/abbreviated medicine name -> catalogue-style Latin text (idempotent). */
export function normaliseQuery(text: string): string {
  return expandAbbreviations(replaceNumberWords(transliterateIndic(text.trim()))).trim();
}
