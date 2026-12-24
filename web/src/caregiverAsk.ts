import type { BrainLoad } from './brainLoad';
import { swapRefusalText, type SwapRefusal } from './clinicalSafety';
import { formatPathText } from './doctorSheet';
import { buildPairMatrix } from './pairMatrix';
import { normalizeBrandKey } from './trigram';
import type { TripleRisk } from './tripleRisk';
import type { BrandSummary, ClashItem, FoodItem, PersonItem, SaferSwapItem } from './types';

export interface CaregiverDbLike {
  listPeople(): PersonItem[];
  listFoods(): FoodItem[];
  searchBrands(query: string, limit?: number): { results: BrandSummary[] };
  checkCabinet(
    brandKeys: string[],
    foodKeys: string[],
    person?: string
  ): {
    clashes: ClashItem[];
    swaps: SaferSwapItem[];
    swapRefusal?: SwapRefusal | null;
    triple?: TripleRisk | null;
    brain?: BrainLoad | null;
    elapsedMs: number;
  };
  getBrandsByKeys(keys: string[]): BrandSummary[];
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
    /** False when the warning was already in the cabinet and is not about what was asked. */
    aboutQuestion?: boolean;
  }[];
  /** Names in the question that are not in our data, so nothing was checked for them. */
  notChecked?: string[];
  /** Pairs with a medicine from the question that our data cannot settle. */
  pairGaps?: string[];
  /** The question mentions something this check does not look at, such as pregnancy or a child. */
  outsideScope?: boolean;
  swaps: { forBrand: string; swapBrand: string; ingredient: string; condition: string }[];
  /** Painkiller + blood pressure medicine + water pill in the checked list. */
  triple?: TripleRisk | null;
  /** Three or more brain-acting medicines in the checked list. */
  brain?: BrainLoad | null;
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
    .replace(/(?<!\d)\.(?!\d)/g, ' ')
    .replace(/[?!;()]/g, ' ')
    .replace(/,/g, ' and ');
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

/** Pregnancy, age, allergies, illness and dose size: none of these are part of the pair check. */
const OUTSIDE_SCOPE_RE =
  /\b(pregnan\w*|breast\s?feed\w*|nursing|baby|infant|toddler|child|children|kids?|years?[\s-]old|allerg\w*|asthma|kidney|liver|ulcer|surgery|alcohol|overdose|how (?:much|many)|double|extra dose)\b/i;

const count = (n: number) => `${n} ${n === 1 ? 'warning' : 'warnings'}`;

/** Names in the question that matched nothing, minus fragments of names that did match. */
function namesNotChecked(unresolved: string[], resolved: BrandSummary[]): string[] {
  const known = resolved.map((b) => b.name.toLowerCase());
  return unresolved.filter((phrase) => {
    const words = phrase.toLowerCase().split(' ');
    return !words.some((w) => w.length >= 3 && known.some((name) => name.split(' ').includes(w)));
  });
}

interface AskedSplit {
  readonly asked: string;
  readonly about: ClashItem[];
  readonly already: ClashItem[];
}

/** Separates warnings about the asked medicine or food from ones the cabinet already had. */
function splitByQuestion(clashes: ClashItem[], brands: BrandSummary[], foods: FoodItem[]): AskedSplit {
  const keys = new Set(brands.map((b) => b.key));
  const foodNames = foods.map((f) => f.name);
  const isAbout = (c: ClashItem) =>
    c.brandKeys.some((k) => keys.has(k)) || foodNames.some((f) => c.title.includes(f) || c.brands.includes(f));
  return {
    asked: [...brands.map((b) => b.name), ...foodNames].join(' + '),
    about: clashes.filter(isAbout),
    already: clashes.filter((c) => !isAbout(c)),
  };
}

/** Pairs of an asked medicine with another one where data is missing and no clash was found. */
function gapsForQuestion(brands: BrandSummary[], clashes: ClashItem[], asked: BrandSummary[]): string[] {
  const keys = new Set(asked.map((b) => b.key));
  return buildPairMatrix(brands, clashes, null)
    .pairs.filter((p) => p.state === 'limited' && (keys.has(p.a.key) || keys.has(p.b.key)))
    .map((p) => `${p.a.name} + ${p.b.name} (${p.unknown.join(', ')})`);
}

function clashHeadline({ asked, about, already }: AskedSplit): string {
  if (!asked) return `Clash found — ${count(already.length)} in our data.`;
  if (about.length === 0) {
    return `${asked}: no clash found in our data. But this cabinet already has ${count(already.length)}.`;
  }
  const rest = already.length > 0 ? ` This cabinet also had ${count(already.length)} already.` : '';
  return `Clash found — ${count(about.length)} about ${asked}.${rest}`;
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
        headline: `'${rawBrand}' is not in our data, so nothing was recorded or checked. Ask a pharmacist.`,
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
      triple: check.triple,
      brain: check.brain,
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
      headline: `'${unresolved.join(', ')}' is not in our data, so it was not checked. Ask a pharmacist.`,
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
      headline: 'I could not find a family member or medicine from our data in that question, so nothing was checked.',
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

  const split = splitByQuestion(check.clashes, resolvedBrands, matchedFoods);
  const pairGaps = gapsForQuestion(db.getBrandsByKeys(allBrandKeys), check.clashes, resolvedBrands);
  const notChecked = namesNotChecked(unresolved, resolvedBrands);

  const warning = unknownPerson
    ? `No household cabinet found for '${unknownPerson}' — checking only the named medicine(s).`
    : undefined;

  const baseHeadline =
    check.clashes.length > 0
      ? clashHeadline(split)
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
    notChecked,
    pairGaps,
    outsideScope: OUTSIDE_SCOPE_RE.test(q),
    clashes: [...split.about, ...split.already].map((c) => ({
      title: c.title,
      severity: c.severity,
      pathText: formatPathText(c.path),
      source: c.source,
      detail: c.detail,
      aboutQuestion: !split.asked || split.about.includes(c),
    })),
    swaps: check.swaps.slice(0, 3).map((s) => ({
      forBrand: s.forBrand,
      swapBrand: s.swapBrand,
      ingredient: s.ingredient,
      condition: s.condition,
    })),
    triple: check.triple,
    brain: check.brain,
    swapRefusal: refusalNote(check),
    elapsedMs: check.elapsedMs,
    disclaimer: DISCLAIMER,
  };
}
