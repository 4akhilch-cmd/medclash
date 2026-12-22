// Recorded Gemini benchmark (alone, and together with the graph): parsing, validation and featured-case selection.
import type { CountryCode } from './types';

export interface LlmSuiteSummary {
  strict: number;
  lenient: number;
  total: number;
  false_alarms?: number;
}

export interface LlmCase {
  id: string;
  suite: string;
  country: CountryCode;
  brands: string[];
  foods: string[];
  brand_keys: string[];
  food_keys: string[];
  expected_verdict: string;
  expected_rule: string;
  llm_verdict: string;
  llm_types: string[];
  llm_explanation: string;
  strict_pass: boolean;
  lenient_pass: boolean;
}

export interface LlmBaseline {
  /** One entry per model used in the run. */
  models: string[];
  run_at: string;
  suites: { ablation: LlmSuiteSummary; blind_v2?: LlmSuiteSummary };
  /** AI and graph used together, when the run measured it. */
  hybrid?: Pick<LlmSuiteSummary, 'strict' | 'total' | 'false_alarms'>;
  cases: LlmCase[];
}

/** Published in eval/RESULTS.md (main suite, 0 false alarms each) and eval/HELDOUT-V2.md (blind set). */
export const PUBLISHED = {
  flat: { strict: 9, total: 40, false_alarms: 0 },
  graph: { strict: 40, total: 40, false_alarms: 0 },
  graphBlind: { strict: 26, total: 40, false_alarms: 0 },
} as const;

export const BASELINE_URL = '/llm-baseline.json';
export const RESULTS_URL = 'https://github.com/4akhilch-cmd/medclash/blob/main/eval/LLM-BASELINE.md';

function toModels(v: unknown): string[] {
  const list = Array.isArray(v) ? v : [v];
  return list.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
}

function isSuite(v: unknown): v is LlmSuiteSummary {
  const s = v as LlmSuiteSummary | null;
  return Boolean(s) && typeof s?.strict === 'number' && typeof s?.total === 'number';
}

function toStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

function toCase(raw: Partial<LlmCase>): LlmCase | null {
  if (typeof raw.id !== 'string' || !Array.isArray(raw.brands)) return null;
  return {
    id: raw.id,
    suite: String(raw.suite ?? ''),
    country: raw.country === 'us' ? 'us' : 'in',
    brands: raw.brands.map(String),
    foods: toStrings(raw.foods),
    brand_keys: toStrings(raw.brand_keys),
    food_keys: toStrings(raw.food_keys),
    expected_verdict: String(raw.expected_verdict ?? ''),
    expected_rule: String(raw.expected_rule ?? ''),
    llm_verdict: String(raw.llm_verdict ?? ''),
    llm_types: toStrings(raw.llm_types),
    llm_explanation: String(raw.llm_explanation ?? ''),
    strict_pass: raw.strict_pass === true,
    lenient_pass: raw.lenient_pass === true,
  };
}

interface RawBaseline {
  model?: unknown;
  run_at?: unknown;
  suites?: { ablation?: unknown; blind_v2?: unknown; hybrid?: unknown };
  hybrid?: unknown;
  cases?: unknown;
}

/** Validates the JSON shape; returns null when the file is missing fields, so the UI hides itself. */
export function parseBaseline(json: unknown): LlmBaseline | null {
  const d = (json ?? {}) as RawBaseline;
  const { ablation, blind_v2: blind, hybrid: nested } = d.suites ?? {};
  const models = toModels(d.model);
  if (models.length === 0 || !isSuite(ablation) || !Array.isArray(d.cases)) return null;
  const hybrid = d.hybrid ?? nested;
  return {
    models,
    run_at: String(d.run_at ?? ''),
    suites: { ablation, blind_v2: isSuite(blind) ? blind : undefined },
    hybrid: isSuite(hybrid) ? hybrid : undefined,
    cases: d.cases.map((c) => toCase(c as Partial<LlmCase>)).filter((c): c is LlmCase => c !== null),
  };
}

export async function loadBaseline(fetcher: typeof fetch = fetch): Promise<LlmBaseline | null> {
  try {
    const res = await fetcher(BASELINE_URL);
    return res.ok ? parseBaseline(await res.json()) : null;
  } catch {
    return null;
  }
}

/** One re-runnable case per rule, in file order and whatever the model's result, so the sample is not hand-picked. */
export function sampleCases(data: LlmBaseline, limit = 4): LlmCase[] {
  const rules = new Set<string>();
  const sample = data.cases.filter((c) => {
    if (c.suite !== 'ablation' || c.brand_keys.length === 0 || rules.has(c.expected_rule)) return false;
    rules.add(c.expected_rule);
    return true;
  });
  return sample.slice(0, limit);
}

export function scoreText(s: Pick<LlmSuiteSummary, 'strict' | 'total'>): string {
  return `${s.strict}/${s.total}`;
}
