import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AI_COMPARE_STRINGS } from '../src/i18n/aiCompare';
import { blindShowcaseCases, loadBaseline, parseBaseline, sampleCases, scoreText } from '../src/llmBaseline';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const evalBaseline = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../eval/llm_baseline.json'), 'utf-8')
);

const sample = {
  model: 'gemini-test',
  run_at: '2026-12-22',
  suites: { ablation: { strict: 7, lenient: 20, total: 40 }, blind_v2: { strict: 15, lenient: 15, total: 40 } },
  cases: [
    { id: 'C05', suite: 'ablation', country: 'in', brands: ['A'], brand_keys: ['a'], strict_pass: false },
    { id: 'C01', suite: 'ablation', country: 'in', brands: ['Dolo 650', 'Sinarest'], brand_keys: ['dolo650', 'sinarest'], strict_pass: false },
    { id: 'C02', suite: 'ablation', country: 'in', brands: ['B'], brand_keys: ['b'], strict_pass: true },
    { id: 'v2-01', suite: 'blind_v2', country: 'in', brands: ['C'], brand_keys: ['c'], strict_pass: false },
    { id: 'C09', suite: 'ablation', country: 'us', brands: ['D'], brand_keys: [], strict_pass: false },
    { bad: true },
  ],
};

describe('llm baseline', () => {
  it('parses valid data and drops malformed cases', () => {
    const d = parseBaseline(sample);
    expect(d?.cases).toHaveLength(5);
    expect(d?.suites.blind_v2?.strict).toBe(15);
    expect(scoreText(d!.suites.ablation)).toBe('7/40');
  });

  it('reads all blind and own scores directly from eval/llm_baseline.json', () => {
    const d = parseBaseline(evalBaseline);
    expect(d).not.toBeNull();
    const blind = d!.suites.blind_v2!;
    expect(scoreText(blind)).toBe('36/40');
    expect(scoreText(blind.graph!)).toBe('26/40');
    expect(scoreText(blind.hybrid!)).toBe('37/40');
    expect(blind.false_alarms).toBe(0);
    expect(blind.negatives).toBe(6);
    expect(blind.graph!.false_alarms).toBe(0);
    expect(blind.hybrid!.false_alarms).toBe(0);

    const own = d!.suites.ablation;
    expect(scoreText(own)).toBe('27/40');
    expect(scoreText(own.graph!)).toBe('40/40');
    expect(scoreText(own.hybrid!)).toBe('40/40');
  });

  it('picks 3 distinct blind showcase cases: AI-only, both caught, and plain AI wrong', () => {
    const d = parseBaseline(evalBaseline)!;
    const picked = blindShowcaseCases(d);
    expect(picked.map((p) => p.kind)).toEqual(['ai_only', 'both', 'ai_wrong']);

    const [aiOnly, both, aiWrong] = picked;
    expect(aiOnly!.item.suite).toBe('blind_v2');
    expect(aiOnly!.item.graph_pass).toBe(false);
    expect(aiOnly!.item.strict_pass).toBe(true);

    expect(both!.item.suite).toBe('blind_v2');
    expect(both!.item.graph_pass).toBe(true);
    expect(both!.item.strict_pass).toBe(true);
    expect(both!.item.brand_keys.length).toBeGreaterThan(0);

    expect(aiWrong!.item.suite).toBe('blind_v2');
    expect(aiWrong!.item.strict_pass).toBe(false);
    expect(aiWrong!.item.graph_pass).toBe(true);
    expect(aiWrong!.item.brand_keys.length).toBeGreaterThan(0);
  });

  it('shows US readers US cases first', () => {
    const picked = blindShowcaseCases(parseBaseline(evalBaseline)!, 'us');
    expect(picked.map((p) => p.item.country)).toEqual(['us', 'us', 'in']);
  });

  it('keeps honest copy in en, hi and te without saying safe or 40/40 beats AI', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = AI_COMPARE_STRINGS[lang];
      expect(s.whyPairBody.length).toBeGreaterThan(30);
      expect(s.ownNote.length).toBeGreaterThan(20);
      expect(s.whyPairBody.toLowerCase()).not.toMatch(/\bsafe\b/);
      expect(s.whyPairBody).not.toContain('40/40');
    }
    expect(AI_COMPARE_STRINGS.en.whyPairBody.toLowerCase()).toContain('graph alone scores lower');
    expect(AI_COMPARE_STRINGS.en.whyPairBody.toLowerCase()).toContain('could not check');
  });

  it('rejects data without a model or ablation summary', () => {
    expect(parseBaseline(null)).toBeNull();
    expect(parseBaseline({ model: 'x', suites: {}, cases: [] })).toBeNull();
  });

  it('samples one re-runnable case per rule, whether or not the model got it right', () => {
    const cases = [
      { id: 'C01', suite: 'ablation', brands: ['A'], brand_keys: ['a'], expected_rule: 'spacing', strict_pass: true },
      { id: 'C02', suite: 'ablation', brands: ['B'], brand_keys: ['b'], expected_rule: 'spacing', strict_pass: false },
      { id: 'C03', suite: 'ablation', brands: ['C'], brand_keys: ['c'], expected_rule: 'same_class', strict_pass: false },
      { id: 'C04', suite: 'ablation', brands: ['D'], brand_keys: [], expected_rule: 'enzyme_clash', strict_pass: false },
      { id: 'v2-01', suite: 'blind_v2', brands: ['E'], brand_keys: ['e'], expected_rule: 'none', strict_pass: false },
    ];
    expect(sampleCases(parseBaseline({ ...sample, cases })!).map((c) => c.id)).toEqual(['C01', 'C03']);
  });

  it('accepts one model or several, and rejects an empty list', () => {
    expect(parseBaseline(sample)?.models).toEqual(['gemini-test']);
    expect(parseBaseline({ ...sample, model: ['a', 'b'] })?.models).toEqual(['a', 'b']);
    expect(parseBaseline({ ...sample, model: [] })).toBeNull();
  });

  it('reads the hybrid summary from the top level or from suites, and ignores a malformed one', () => {
    const hybrid = { strict: 39, total: 40, false_alarms: 1 };
    expect(parseBaseline({ ...sample, hybrid })?.hybrid).toEqual(hybrid);
    expect(parseBaseline({ ...sample, suites: { ...sample.suites, hybrid } })?.hybrid).toEqual(hybrid);
    expect(parseBaseline({ ...sample, hybrid: { strict: '39' } })?.hybrid).toBeUndefined();
    expect(parseBaseline(sample)?.hybrid).toBeUndefined();
  });

  it('loads through fetch and returns null on failure', async () => {
    const ok = (async () => ({ ok: true, json: async () => sample })) as unknown as typeof fetch;
    const missing = (async () => ({ ok: false })) as unknown as typeof fetch;
    const broken = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect((await loadBaseline(ok))?.models).toEqual(['gemini-test']);
    expect(await loadBaseline(missing)).toBeNull();
    expect(await loadBaseline(broken)).toBeNull();
  });
});
