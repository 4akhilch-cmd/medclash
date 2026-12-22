// Shapes and validators shared by the second-opinion function and the web client. No runtime dependencies.

export const CONCERN_TYPES = [
  'duplicate_ingredient',
  'same_class',
  'drug_interaction',
  'food_interaction',
  'timing',
  'other',
] as const;
export const CONCERN_SEVERITIES = ['major', 'moderate', 'minor'] as const;
export const OPINION_LANGS = ['en', 'hi', 'te'] as const;
export const ERROR_CODES = ['not_configured', 'busy', 'rate_limited', 'bad_request'] as const;

export type ConcernType = (typeof CONCERN_TYPES)[number];
export type ConcernSeverity = (typeof CONCERN_SEVERITIES)[number];
export type OpinionLang = (typeof OPINION_LANGS)[number];
export type OpinionErrorCode = (typeof ERROR_CODES)[number];

export interface AiConcern {
  type: ConcernType;
  items: string[];
  reason: string;
  severity: ConcernSeverity;
}

export interface SecondOpinion {
  model: string;
  concerns: AiConcern[];
  unrecognised: string[];
}

export interface OpinionRequest {
  country: 'in' | 'us';
  brands: string[];
  foods: string[];
  lang: OpinionLang;
}

export const LIMITS = { brands: 12, foods: 8, nameChars: 80, concerns: 20, itemsPerConcern: 6, reasonChars: 300 } as const;

const REQUEST_KEYS = new Set(['country', 'brands', 'foods', 'lang']);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function oneOf<T extends string>(options: readonly T[], v: unknown): T | null {
  return options.find((o) => o === v) ?? null;
}

/** Collapses whitespace and removes control and direction-override characters. */
export function cleanText(v: unknown, maxChars: number): string {
  if (typeof v !== 'string') return '';
  const flat = v.replace(/[\p{Cc}\u2028\u2029\u202A-\u202E\u2066-\u2069]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return flat.length > maxChars ? `${flat.slice(0, maxChars - 1).trimEnd()}…` : flat;
}

function nameList(v: unknown, maxItems: number): string[] | null {
  if (!Array.isArray(v) || v.length > maxItems) return null;
  const names: string[] = [];
  for (const raw of v) {
    if (typeof raw !== 'string' || raw.length > LIMITS.nameChars) return null;
    const name = cleanText(raw, LIMITS.nameChars);
    if (!name) return null;
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/** Strict request check: exact keys, known country and language, bounded lists, at least two items to compare. */
export function parseRequest(json: unknown): OpinionRequest | null {
  if (!isRecord(json) || Object.keys(json).some((k) => !REQUEST_KEYS.has(k))) return null;
  const country = oneOf(['in', 'us'] as const, json.country);
  const lang = oneOf(OPINION_LANGS, json.lang);
  const brands = nameList(json.brands, LIMITS.brands);
  const foods = nameList(json.foods, LIMITS.foods);
  if (!country || !lang || !brands || !foods) return null;
  if (brands.length === 0 || brands.length + foods.length < 2) return null;
  return { country, lang, brands, foods };
}

function cleanNames(v: unknown, maxItems: number): string[] {
  if (!Array.isArray(v)) return [];
  const names = v.map((n) => cleanText(n, LIMITS.nameChars)).filter(Boolean);
  return [...new Set(names)].slice(0, maxItems);
}

function parseConcern(raw: unknown): AiConcern | null {
  if (!isRecord(raw)) return null;
  const type = oneOf(CONCERN_TYPES, raw.type);
  const severity = oneOf(CONCERN_SEVERITIES, raw.severity);
  const items = cleanNames(raw.items, LIMITS.itemsPerConcern);
  const reason = cleanText(raw.reason, LIMITS.reasonChars);
  return type && severity && items.length > 0 && reason ? { type, severity, items, reason } : null;
}

/** Validates a model answer. Null when the overall shape is wrong; single malformed concerns are dropped. */
export function parseOpinion(json: unknown, model: string): SecondOpinion | null {
  if (!isRecord(json) || !Array.isArray(json.concerns) || !Array.isArray(json.unrecognised)) return null;
  const concerns = json.concerns.map(parseConcern).filter((c): c is AiConcern => c !== null);
  if (json.concerns.length > 0 && concerns.length === 0) return null;
  return {
    model,
    concerns: concerns.slice(0, LIMITS.concerns),
    unrecognised: cleanNames(json.unrecognised, LIMITS.brands + LIMITS.foods),
  };
}

export function parseErrorCode(json: unknown): OpinionErrorCode | null {
  return isRecord(json) ? oneOf(ERROR_CODES, json.error) : null;
}
