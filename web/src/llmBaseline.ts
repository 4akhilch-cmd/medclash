// Recorded Gemini benchmark (alone, graph alone, and both together): parsing, validation and blind-case selection.
import type { CountryCode } from './types';

export interface SuiteSubScore {
  strict: number;
  total: number;
  false_alarms?: number;
  caught?: number;
  verified?: number;
}

export interface LlmSuiteSummary {
  strict: number;
  lenient: number;
  total: number;
  negatives?: number;
  false_alarms?: number;
  graph?: SuiteSubScore;
  hybrid?: SuiteSubScore;
}

export interface LlmCase {
  id: string;
  suite: string;
  category: string;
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
  graph_verdict: string;
  graph_rules: string[];
  graph_pass: boolean;
}

export type BlindCaseKind = 'ai_only' | 'both' | 'ai_wrong';

export interface BlindShowcaseCase {
  kind: BlindCaseKind;
  item: LlmCase;
}

export interface LlmBaseline {
  /** One entry per model used in the run. */
  models: string[];
  run_at: string;
  suites: { ablation: LlmSuiteSummary; blind_v2?: LlmSuiteSummary };
  /** Top-level fallback hybrid score when older fixtures omit suites.*.hybrid. */
  hybrid?: SuiteSubScore;
  cases: LlmCase[];
}

export const BASELINE_URL = '/llm-baseline.json';
export const RESULTS_URL = 'https://github.com/4akhilch-cmd/medclash/blob/main/eval/LLM-BASELINE.md';

function toModels(v: unknown): string[] {
  const list = Array.isArray(v) ? v : [v];
  return list.filter((m): m is string => typeof m === 'string' && m.trim() !== '');
}

function toSubScore(v: unknown): SuiteSubScore | undefined {
  const s = v as Partial<SuiteSubScore> | null;
  if (!s || typeof s.strict !== 'number' || typeof s.total !== 'number') return undefined;
  return {
    strict: s.strict,
    total: s.total,
    false_alarms: typeof s.false_alarms === 'number' ? s.false_alarms : undefined,
    caught: typeof s.caught === 'number' ? s.caught : undefined,
    verified: typeof s.verified === 'number' ? s.verified : undefined,
  };
}

function toSuite(v: unknown): LlmSuiteSummary | undefined {
  const s = v as Record<string, unknown> | null;
  if (!s || typeof s.strict !== 'number' || typeof s.total !== 'number') return undefined;
  return {
    strict: s.strict,
    lenient: typeof s.lenient === 'number' ? s.lenient : s.strict,
    total: s.total,
    negatives: typeof s.negatives === 'number' ? s.negatives : undefined,
    false_alarms: typeof s.false_alarms === 'number' ? s.false_alarms : undefined,
    graph: toSubScore(s.graph),
    hybrid: toSubScore(s.hybrid),
  };
}

function toStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}

function toCase(raw: Partial<LlmCase>): LlmCase | null {
  if (typeof raw.id !== 'string' || !Array.isArray(raw.brands)) return null;
  return {
    id: raw.id,
    suite: String(raw.suite ?? ''),
    category: String(raw.category ?? ''),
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
    graph_verdict: String(raw.graph_verdict ?? ''),
    graph_rules: toStrings(raw.graph_rules),
    graph_pass: raw.graph_pass === true,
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
  const ablation = toSuite(d.suites?.ablation);
  const models = toModels(d.model);
  if (models.length === 0 || !ablation || !Array.isArray(d.cases)) return null;
  const blind = toSuite(d.suites?.blind_v2);
  const hybrid = toSubScore(d.hybrid ?? d.suites?.hybrid);
  return {
    models,
    run_at: String(d.run_at ?? ''),
    suites: { ablation, blind_v2: blind },
    hybrid,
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

/** Three blind-set cases: graph missed & AI caught, both caught, and plain AI wrong. Runnable cases and the reader's own country come first. */
export function blindShowcaseCases(data: LlmBaseline, country: CountryCode = 'in'): BlindShowcaseCase[] {
  const all = data.cases.filter((c) => c.suite === 'blind_v2');
  const blind = [...all.filter((c) => c.country === country), ...all.filter((c) => c.country !== country)];
  const aiOnly = blind.find((c) => !c.graph_pass && c.strict_pass && c.expected_verdict === 'CLASH_FOUND');
  const both =
    blind.find((c) => c.graph_pass && c.strict_pass && c.expected_verdict === 'CLASH_FOUND' && c.brand_keys.length > 0) ??
    blind.find((c) => c.graph_pass && c.strict_pass && c.expected_verdict === 'CLASH_FOUND');
  const aiWrong =
    blind.find((c) => !c.strict_pass && c.graph_pass && c.brand_keys.length > 0) ??
    blind.find((c) => !c.strict_pass);

  const out: BlindShowcaseCase[] = [];
  if (aiOnly) out.push({ kind: 'ai_only', item: aiOnly });
  if (both) out.push({ kind: 'both', item: both });
  if (aiWrong) out.push({ kind: 'ai_wrong', item: aiWrong });
  return out;
}

/** One re-runnable case per rule from the build set, in file order. */
export function sampleCases(data: LlmBaseline, limit = 4): LlmCase[] {
  const rules = new Set<string>();
  const sample = data.cases.filter((c) => {
    if (c.suite !== 'ablation' || c.brand_keys.length === 0 || rules.has(c.expected_rule)) return false;
    rules.add(c.expected_rule);
    return true;
  });
  return sample.slice(0, limit);
}

export function scoreText(s: Pick<SuiteSubScore, 'strict' | 'total'>): string {
  return `${s.strict}/${s.total}`;
}
