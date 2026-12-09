import { formatPathText } from './doctorSheet';
import { normalizeBrandKey } from './trigram';
import type { BrandSummary, ClashItem, FoodItem, PersonItem, SaferSwapItem } from './types';

export interface CaregiverDbLike {
  listPeople(): PersonItem[];
  listFoods(): FoodItem[];
  searchBrands(query: string, limit?: number): { results: BrandSummary[] };
  checkCabinet(
    brandKeys: string[],
    foodKeys: string[]
  ): { clashes: ClashItem[]; swaps: SaferSwapItem[]; elapsedMs: number };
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
  elapsedMs: number;
  disclaimer: string;
}

const DISCLAIMER =
  'Information only, not medical advice. Check with your doctor or pharmacist.';

const REMEMBER_RE =
  /^(?:remember\s*[:\-]?\s*)?(?<person>[A-Za-z]+)\s+(?:started|began|is\s+now\s+taking|now\s+takes|added|takes)\s+(?<brand>.+?)(?:\s+(?:for|since|daily|twice|once)\b.*)?[.!?]?$/i;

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
  const { results } = db.searchBrands(phrase, 5);
  if (results.length === 0) return null;

  const pKey = normalizeBrandKey(phrase);
  for (const c of results) {
    if (c.key === pKey || (pKey.length >= 4 && c.key.startsWith(pKey))) {
      return c;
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

function extractPhrases(question: string, person: string | null, foods: FoodItem[]): string[] {
  let cleaned = question.replace(/[?!.,;()]/g, ' ');
  if (person) {
    cleaned = cleaned.replace(new RegExp(`\\b${person}(?:'s)?\\b`, 'gi'), ' ');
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
    const check = db.checkCabinet(brandKeys, []);

    return {
      intent: 'remember',
      verdict: check.clashes.length > 0 ? 'CLASH_FOUND' : 'NO_CLASH_FOUND',
      headline:
        check.clashes.length > 0
          ? `Recorded (${recorded.person})-[:TAKES]->(${recorded.brand}) in Relate WASM — ${check.clashes.length} clash path(s) found.`
          : `Recorded (${recorded.person})-[:TAKES]->(${recorded.brand}) in Relate WASM — no clash found in our data.`,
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
      elapsedMs: check.elapsedMs,
      disclaimer: DISCLAIMER,
    };
  }

  // 2. General caregiver question
  const personObj =
    people.find((p) => new RegExp(`\\b${p.name}(?:'s)?\\b`, 'i').test(q)) ?? null;
  const matchedFoods = detectFoods(q, foods);
  const phrases = extractPhrases(q, personObj?.name ?? null, matchedFoods);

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
    matchedFoods.map((f) => f.key)
  );

  return {
    intent: 'check',
    verdict: check.clashes.length > 0 ? 'CLASH_FOUND' : 'NO_CLASH_FOUND',
    headline:
      check.clashes.length > 0
        ? `CLASH FOUND — ${check.clashes.length} verified Relate graph path(s) detected in ${check.elapsedMs} ms.`
        : `No clash found in our data across ${allBrandKeys.length} medicine(s) (${check.elapsedMs} ms).`,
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
    elapsedMs: check.elapsedMs,
    disclaimer: DISCLAIMER,
  };
}
