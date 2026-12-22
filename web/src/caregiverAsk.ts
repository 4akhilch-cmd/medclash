import { swapRefusalText, type SwapRefusal } from './clinicalSafety';
import { formatPathText } from './doctorSheet';
import { normalizeBrandKey } from './trigram';
import type { BrandSummary, ClashItem, FoodItem, PersonItem, SaferSwapItem } from './types';

export interface CaregiverDbLike {
  listPeople(): PersonItem[];
  listFoods(): FoodItem[];
  searchBrands(query: string, limit?: number): { results: BrandSummary[] };
  checkCabinet(
    brandKeys: string[],
    foodKeys: string[],
    person?: string
  ): { clashes: ClashItem[]; swaps: SaferSwapItem[]; swapRefusal?: SwapRefusal | null; elapsedMs: number };
  recordPersonTakes(
    personName: string,
    brandKey: string,
    dose?: string,
    since?: string
  ): { person: string; brand: string; brandKey: string };
}

export interface CaregiverAnswer {
  intent: 'remember' | 'check' | 'not_found';
  verdict: 'CLASH_FOUND' | 'NO_CLASH_FOUND' | 'NOT_FOUND';
  headline: string;
  warning?: string;
  person?: string;
  recorded?: { person: string; brand: string; brandKey: string };
  brandsChecked: string[];
  foodsChecked: string[];
  clashes: {
    title: string;
    severity: string;
    pathText: string;
    source: string;
    detail: string;
  }[];
  swaps: { forBrand: string; swapBrand: string; ingredient: string; condition: string }[];
  /** Set instead of swaps for a high-risk cabinet (queries/high_risk_cabinet.cypher). */
  swapRefusal?: string;
  elapsedMs: number;
  disclaimer: string;
}

function refusalNote(check: { swapRefusal?: SwapRefusal | null }): string | undefined {
  return check.swapRefusal ? swapRefusalText(check.swapRefusal) : undefined;
}

const DISCLAIMER =
  'Information only, not medical advice. Check with your doctor or pharmacist.';

const REMEMBER_RE =
  /^(?:remember\s*[:-]?\s*)?(?<person>[A-Za-z]+)\s+(?:started|began|is\s+now\s+taking|now\s+takes|added|takes)\s+(?<brand>.+?)(?:\s+(?:for|since|daily|twice|once)\b.*)?[.!?]?$/i;

const STOP_WORDS = new Set([
  'can', 'could', 'should', 'may', 'is', 'it', 'ok', 'okay', 'safe', 'to', 'take', 'have',
  'drink', 'eat', 'give', 'for', 'with', 'and', 'or', 'a', 'an', 'the', 'of', 'in', 'on',
  'my', 'what', 'check', 'medicines', 'medicine', 'cabinet', 'pills', 'tablets', 'together',
  'clash', 'clashes', 'interaction', 'interactions', 'pain', 'knee', 'headache', 'fever',
  'cold', 'flu', 'acidity', 'bp', 'cholesterol', 'diabetes', 'juice', 'taking', 'started',
  'remember', 'mom', 'dad', 'grandpa', 'grandma', 'does', 'do', 'i', 'her', 'his', 'their',
  'she', 'he', 'get', 'use', 'any',
]);

function trigrams(text: string): Set<string> {
  const s = ` ${text.trim().toLowerCase()} `;
  const out = new Set<string>();
  if (s.length < 3) {
    out.add(s);
    return out;
  }
  for (let i = 0; i <= s.length - 3; i++) {
    out.add(s.slice(i, i + 3));
  }
  return out;
}

function resolveBrand(db: CaregiverDbLike, phrase: string): BrandSummary | null {
  const { results } = db.searchBrands(phrase, 8);
  if (results.length === 0) return null;

  const pKey = normalizeBrandKey(phrase);
  const exact = results.find((c) => c.key === pKey);
  if (exact) return exact;

  if (pKey.length >= 4) {
    const prefixMatches = results.filter((c) => c.key.startsWith(pKey));
    if (prefixMatches.length > 0) {
      prefixMatches.sort((a, b) => {
        const popDiff = (b.popular ?? 0) - (a.popular ?? 0);
        if (popDiff !== 0) return popDiff;
        return (b.score ?? 0) - (a.score ?? 0);
      });
      return prefixMatches[0]!;
    }
  }

  const top = results[0]!;
  const score = top.score ?? 0;
  if (score >= 0.52) {
    const qTri = trigrams(phrase);
    const cTri = trigrams(top.name);
    let shared = 0;
    for (const t of qTri) if (cTri.has(t)) shared++;
    const overlap = shared / Math.max(1, Math.min(qTri.size, cTri.size));
    if (overlap >= 0.35) return top;
  }
  return null;
}

function detectUnknownPerson(question: string, knownPeople: PersonItem[]): string | null {
  const knownLower = new Set(knownPeople.map((p) => p.name.toLowerCase()));
  const patterns = [
    /\b(?:[Cc]an|[Cc]ould|[Ss]hould|[Mm]ay|[Dd]oes|[Ww]ill)\s+([A-Z][A-Za-z]{2,})\s+(?:take|have|eat|drink|use|get|start)\b/,
    /\b([A-Z][A-Za-z]{2,})'s\b/,
  ];
  for (const re of patterns) {
    const m = question.match(re);
    const cand = m?.[1]?.trim();
    if (cand && !knownLower.has(cand.toLowerCase()) && !STOP_WORDS.has(cand.toLowerCase())) {
      return cand;
    }
  }
  return null;
}

function detectFoods(question: string, foods: FoodItem[]): FoodItem[] {
  const ql = question.toLowerCase();
  const matched: FoodItem[] = [];
  for (const f of foods) {
    const fl = f.name.toLowerCase();
    const firstWord = fl.split(' ')[0] ?? fl;
    if (
      ql.includes(fl) ||
      (firstWord.length >= 5 && new RegExp(`\\b${firstWord}\\b`, 'i').test(ql)) ||
      (fl.includes('st john') && /st\.?\s*john/i.test(ql))
    ) {
      matched.push(f);
    }
  }
  return matched;
}

function extractPhrases(question: string, person: string | null, foods: FoodItem[], unknownPerson?: string | null): string[] {
  // Replace non-ASCII script spans (e.g. Hindi/Telugu words in Hinglish queries) with spaces
  // so embedded Latin Indian brand names like "Dolo 650" extract cleanly.
  let cleaned = question
    .replace(/[^\x20-\x7E]+/g, ' ')
    .replace(/[?!.,;()]/g, ' ');
  if (person) {
    cleaned = cleaned.replace(new RegExp(`\\b${person}(?:'s)?\\b`, 'gi'), ' ');
  }
  if (unknownPerson) {
    cleaned = cleaned.replace(new RegExp(`\\b${unknownPerson}(?:'s)?\\b`, 'gi'), ' ');
  }
  for (const f of foods) {
    cleaned = cleaned.replace(new RegExp(f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), ' ');
    const first = f.name.split(' ')[0];
    if (first && first.length >= 5) {
      cleaned = cleaned.replace(new RegExp(`\\b${first}\\b`, 'gi'), ' ');
    }
  }

  const phrases: string[] = [];
  const takeMatch = cleaned.match(
    /\b(?:take|taking|started|give|use|add)\s+([A-Za-z0-9 &-]+?)(?:\s+(?:for|with|and|if|when|daily|today|tonight)\b|$)/i
  );
  if (takeMatch?.[1]?.trim()) {
    phrases.push(takeMatch[1].trim());
  }

  const tokens = cleaned.split(/\s+/).filter(Boolean);
  let span: string[] = [];
  for (const tok of tokens) {
    if (STOP_WORDS.has(tok.toLowerCase()) && tok !== '&') {
      if (span.length > 0) {
        phrases.push(span.join(' '));
        span = [];
      }
    } else {
      span.push(tok);
    }
  }
  if (span.length > 0) phrases.push(span.join(' '));

  const out: string[] = [];
  for (const p of phrases) {
    const trimmed = p.replace(/^[\s&-]+|[\s&-]+$/g, '');
    if (trimmed && !STOP_WORDS.has(trimmed.toLowerCase()) && !out.includes(trimmed)) {
      out.push(trimmed);
    }
  }
  return out;
}

/**
 * Deterministic in-browser Caregiver Assistant running over the exact same
 * Relate WASM named queries as `agent/ask.py` (zero API keys, zero hallucinations).
 */
export function askCaregiverInBrowser(question: string, db: CaregiverDbLike): CaregiverAnswer {
  const q = question.trim();
  const people = db.listPeople();
  const foods = db.listFoods();

  // 1. Household memory update ("Mom started Crocin Cold & Flu")
  const mRem = q.match(REMEMBER_RE);
  if (mRem?.groups?.person && mRem.groups.brand) {
    const rawPerson = mRem.groups.person.trim();
    const rawBrand = mRem.groups.brand.trim();
    const matchedPerson =
      people.find((p) => p.name.toLowerCase() === rawPerson.toLowerCase())?.name ??
      rawPerson[0]!.toUpperCase() + rawPerson.slice(1).toLowerCase();

    const matchedBrand = resolveBrand(db, rawBrand);
    if (!matchedBrand) {
      return {
        intent: 'not_found',
        verdict: 'NOT_FOUND',
        headline: `I found no path for '${rawBrand}' in my data, so nothing was recorded.`,
        person: matchedPerson,
        brandsChecked: [],
        foodsChecked: [],
        clashes: [],
        swaps: [],
        elapsedMs: 0,
        disclaimer: DISCLAIMER,
      };
    }

    const recorded = db.recordPersonTakes(matchedPerson, matchedBrand.key);
    const updatedPeople = db.listPeople();
    const personObj = updatedPeople.find((p) => p.name.toLowerCase() === matchedPerson.toLowerCase());
    const brandKeys = personObj?.brands.map((b) => b.key) ?? [matchedBrand.key];
    const check = db.checkCabinet(brandKeys, [], recorded.person);

    return {
      intent: 'remember',
      verdict: check.clashes.length > 0 ? 'CLASH_FOUND' : 'NO_CLASH_FOUND',
      headline:
        check.clashes.length > 0
          ? `Added ${recorded.brand} to ${recorded.person}'s medicines — ${check.clashes.length} ${check.clashes.length === 1 ? 'clash' : 'clashes'} found.`
          : check.swapRefusal
            ? `Added ${recorded.brand} to ${recorded.person}'s medicines — no clash found in our data, but this cabinet has high-risk medicines.`
            : `Added ${recorded.brand} to ${recorded.person}'s medicines — no clash found in our data.`,
      person: recorded.person,
      recorded,
      brandsChecked: personObj?.brands.map((b) => b.name) ?? [recorded.brand],
      foodsChecked: [],
      clashes: check.clashes.map((c) => ({
        title: c.title,
        severity: c.severity,
        pathText: formatPathText(c.path),
        source: c.source,
        detail: c.detail,
      })),
      swaps: check.swaps.slice(0, 3).map((s) => ({
        forBrand: s.forBrand,
        swapBrand: s.swapBrand,
        ingredient: s.ingredient,
        condition: s.condition,
      })),
      swapRefusal: refusalNote(check),
      elapsedMs: check.elapsedMs,
      disclaimer: DISCLAIMER,
    };
  }

  // 2. General caregiver question
  const personObj =
    people.find((p) => new RegExp(`\\b${p.name}(?:'s)?\\b`, 'i').test(q)) ?? null;
  const unknownPerson = personObj ? null : detectUnknownPerson(q, people);
  const matchedFoods = detectFoods(q, foods);
  const phrases = extractPhrases(q, personObj?.name ?? null, matchedFoods, unknownPerson);

  const resolvedBrands: BrandSummary[] = [];
  const unresolved: string[] = [];
  for (const ph of phrases) {
    const b = resolveBrand(db, ph);
    if (b) {
      if (!resolvedBrands.some((x) => x.key === b.key)) resolvedBrands.push(b);
    } else {
      unresolved.push(ph);
    }
  }

  if (unresolved.length > 0 && resolvedBrands.length === 0 && matchedFoods.length === 0) {
    return {
      intent: 'not_found',
      verdict: 'NOT_FOUND',
      headline: `I found no path for '${unresolved.join(', ')}' in my data.`,
      person: personObj?.name,
      brandsChecked: [],
      foodsChecked: [],
      clashes: [],
      swaps: [],
      elapsedMs: 0,
      disclaimer: DISCLAIMER,
    };
  }

  const cabinetKeys = personObj?.brands.map((b) => b.key) ?? [];
  const allBrandKeys = Array.from(new Set([...cabinetKeys, ...resolvedBrands.map((b) => b.key)]));
  if (allBrandKeys.length === 0) {
    return {
      intent: 'not_found',
      verdict: 'NOT_FOUND',
      headline: 'I found no path for that in my data (no recognized household member or medicine brand).',
      brandsChecked: [],
      foodsChecked: [],
      clashes: [],
      swaps: [],
      elapsedMs: 0,
      disclaimer: DISCLAIMER,
    };
  }

  const check = db.checkCabinet(
    allBrandKeys,
    matchedFoods.map((f) => f.key),
    personObj?.name
  );

  const warning = unknownPerson
    ? `No household cabinet found for '${unknownPerson}' — checking only the named medicine(s).`
    : undefined;

  const baseHeadline =
    check.clashes.length > 0
      ? `Clash found — ${check.clashes.length} ${check.clashes.length === 1 ? 'warning' : 'warnings'} in our data.`
      : check.swapRefusal
        ? `No clash found in our data, but this cabinet has high-risk medicines — ask a pharmacist.`
        : `No clash found in our data across ${allBrandKeys.length} ${allBrandKeys.length === 1 ? 'medicine' : 'medicines'}.`;

  return {
    intent: 'check',
    verdict: check.clashes.length > 0 ? 'CLASH_FOUND' : 'NO_CLASH_FOUND',
    headline: warning ? `${warning} ${baseHeadline}` : baseHeadline,
    warning,
    person: personObj?.name,
    brandsChecked: resolvedBrands.map((b) => b.name),
    foodsChecked: matchedFoods.map((f) => f.name),
    clashes: check.clashes.map((c) => ({
      title: c.title,
      severity: c.severity,
      pathText: formatPathText(c.path),
      source: c.source,
      detail: c.detail,
    })),
    swaps: check.swaps.slice(0, 3).map((s) => ({
      forBrand: s.forBrand,
      swapBrand: s.swapBrand,
      ingredient: s.ingredient,
      condition: s.condition,
    })),
    swapRefusal: refusalNote(check),
    elapsedMs: check.elapsedMs,
    disclaimer: DISCLAIMER,
  };
}
