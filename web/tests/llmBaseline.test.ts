import { describe, expect, it } from 'vitest';
import { loadBaseline, parseBaseline, sampleCases, scoreText } from '../src/llmBaseline';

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
