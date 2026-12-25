// Unit tests for C's segmented dose strip (1..12 doses, >12 grouped, exact crossing index, en/hi/te copy, hero SSR).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { WarningsHero } from '../src/components/WarningsHero';
import type { DailyDoseFact } from '../src/doseFacts';
import { buildDoseStripModel } from '../src/doseStrip';
import { buildWarningFindings } from '../src/findingsModel';
import { DOSE_STRIP_STRINGS } from '../src/i18n/doseStrip';
import type { ClashItem } from '../src/types';

function dailyFact(totalMg: number, limitMg: number, breakdown?: string): DailyDoseFact {
  const overMg = Math.max(0, totalMg - limitMg);
  return { kind: 'daily', ingredient: 'Acetaminophen (paracetamol)', totalMg, limitMg, overMg, isOver: overMg > 0, breakdown };
}

describe('buildDoseStripModel', () => {
  it('builds 10 individual chips for US Mom (4x325 + 6x500) with 10th dose crossing at 40%', () => {
    const model = buildDoseStripModel(
      dailyFact(4300, 4000, '325 mg × 4 + 500 mg × 6'),
      ['NyQuil Severe Cold & Flu', 'Tylenol Extra Strength 500']
    );
    expect(model.chips).toHaveLength(10);
    expect(model.grouped).toBe(false);
    expect(model.crossingDose).toBe(10);
    expect(model.limitPct).toBeCloseTo(93.02, 2);
    expect(model.chips.slice(0, 4).map((c) => c.label)).toEqual(['325', '325', '325', '325']);
    expect(model.chips.slice(4).map((c) => c.label)).toEqual(['500', '500', '500', '500', '500', '500']);
    expect(model.chips.slice(0, 9).every((c) => c.state === 'ok')).toBe(true);
    expect(model.chips[9]).toMatchObject({ state: 'crossing', safePct: 40 });
    expect(model.terms[0]).toMatchObject({ brand: 'NyQuil', count: 4, mg: 325 });
    expect(model.terms[1]).toMatchObject({ brand: 'Tylenol', count: 6, mg: 500 });
  });

  it('builds 7 individual chips for India Mom (4x650 + 3x500) with 7th dose crossing at 80%', () => {
    const model = buildDoseStripModel(
      dailyFact(4100, 4000, '650 mg × 4 + 500 mg × 3'),
      ['Dolo 650', 'Sinarest']
    );
    expect(model.chips).toHaveLength(7);
    expect(model.crossingDose).toBe(7);
    expect(model.chips[6]).toMatchObject({ state: 'crossing', safePct: 80 });
  });

  it('keeps all chips ok with remainder track when under the limit, and handles exact limit', () => {
    const under = buildDoseStripModel(dailyFact(3450, 4000, '650 mg × 3 + 500 mg × 3'), ['Dolo 650', 'Sinarest']);
    expect(under.chips).toHaveLength(6);
    expect(under.crossingDose).toBeNull();
    expect(under.chips.every((c) => c.state === 'ok')).toBe(true);
    expect(under.remainderMg).toBe(550);
    expect(under.limitPct).toBe(100);

    const exact = buildDoseStripModel(dailyFact(4000, 4000, '500 mg × 4 + 500 mg × 4'), ['Brand A', 'Brand B']);
    expect(exact.crossingDose).toBeNull();
    expect(exact.chips.every((c) => c.state === 'ok')).toBe(true);

    const nextOver = buildDoseStripModel(dailyFact(4500, 4000, '500 mg × 4 + 500 mg × 5'), ['Brand A', 'Brand B']);
    expect(nextOver.crossingDose).toBe(9);
    expect(nextOver.chips[8]).toMatchObject({ state: 'crossing', safePct: 0 });
  });

  it('marks crossing and all subsequent chips red when multiple doses exceed the limit', () => {
    const model = buildDoseStripModel(dailyFact(6900, 4000, '650 mg × 6 + 500 mg × 6'), ['Dolo 650', 'Sinarest']);
    expect(model.chips).toHaveLength(12);
    expect(model.grouped).toBe(false);
    expect(model.crossingDose).toBe(7);
    expect(model.chips[6]).toMatchObject({ state: 'crossing', safePct: 20 });
    expect(model.chips.slice(7).every((c) => c.state === 'over')).toBe(true);
  });

  it('groups sensibly to <= 12 chips above 12 doses while preserving exact crossing dose and total mg', () => {
    for (const [c1, c2, expectedCross] of [
      [8, 8, 11],
      [7, 7, 11],
      [12, 12, 13],
    ] as const) {
      const total = 325 * c1 + 500 * c2;
      const model = buildDoseStripModel(dailyFact(total, 4000, `325 mg × ${c1} + 500 mg × ${c2}`), ['NyQuil', 'Tylenol']);
      expect(model.grouped).toBe(true);
      expect(model.chips.length).toBeLessThanOrEqual(12);
      expect(model.crossingDose).toBe(expectedCross);
      expect(model.chips.reduce((s, c) => s + c.mg, 0)).toBe(total);
      expect(model.chips.some((c) => c.label.includes('×'))).toBe(true);
    }
  });

  it('falls back cleanly when breakdown math is absent', () => {
    const model = buildDoseStripModel(dailyFact(2000, 4000), ['Brand A', 'Brand B']);
    expect(model.chips).toHaveLength(1);
    expect(model.crossingDose).toBeNull();
  });
});

describe('DOSE_STRIP_STRINGS & WarningsHero rendering', () => {
  it('provides localized crossing copy in en, hi and te without saying safe', () => {
    expect(DOSE_STRIP_STRINGS.en.doseCrossesLimit(1)).toBe('1st dose crosses limit');
    expect(DOSE_STRIP_STRINGS.en.doseCrossesLimit(2)).toBe('2nd dose crosses limit');
    expect(DOSE_STRIP_STRINGS.en.doseCrossesLimit(3)).toBe('3rd dose crosses limit');
    expect(DOSE_STRIP_STRINGS.en.doseCrossesLimit(10)).toBe('10th dose crosses limit');
    expect(DOSE_STRIP_STRINGS.en.doseCrossesLimit(11)).toBe('11th dose crosses limit');
    expect(DOSE_STRIP_STRINGS.en.doseCrossesLimit(21)).toBe('21st dose crosses limit');

    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = DOSE_STRIP_STRINGS[lang];
      const text = [s.doseCrossesLimit(10), s.overLegend('300'), s.medicineCount(4)].join(' ');
      expect(text.length).toBeGreaterThan(10);
      expect(text.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
  });

  it('renders C dose strip and all existing numbers inside WarningsHero', () => {
    const clash: ClashItem = {
      id: 'dup-us-mom',
      clashKey: 'dup-us-mom',
      type: 'duplicate_ingredient',
      severity: 'major',
      title: 'Duplicate Acetaminophen',
      summary: 'Both contain Acetaminophen.',
      detail: '4,300 mg/day of Acetaminophen (paracetamol) at the current doses — OVER the adult max of 4,000 mg/day (325 mg × 4 + 500 mg × 6).',
      brands: ['NyQuil Severe Cold & Flu', 'Tylenol Extra Strength 500'],
      brandKeys: ['nyquilseverecoldflu', 'tylenolextrastrength500'],
      source: 'FDA',
      cypher: 'MATCH (b:Brand) RETURN b',
      querySource: 'duplicate_ingredient',
      params: {},
      path: [
        { label: 'Brand', name: 'NyQuil Severe Cold & Flu' },
        { rel: 'CONTAINS' },
        { label: 'Ingredient', name: 'Acetaminophen (paracetamol)' },
        { rel: 'CONTAINS_REV' },
        { label: 'Brand', name: 'Tylenol Extra Strength 500' },
      ],
    };
    const findings = buildWarningFindings([clash]);
    const html = renderToStaticMarkup(
      createElement(WarningsHero, {
        findings,
        activeFinding: findings[0]!,
        activePerson: 'Mom',
        lang: 'en',
        country: 'us',
        aiLoading: false,
        onSelectFinding: () => undefined,
        onAskAi: () => undefined,
        onSeeWhy: () => undefined,
      })
    );
    expect(html).toContain('data-testid="dose-meter"');
    expect(html).toContain('data-testid="dose-breakdown"');
    expect(html).toContain('data-testid="dose-strip"');
    expect(html).toContain('4,300 mg');
    expect(html).toContain('300 mg over the limit');
    expect(html).toContain('Adult limit: 4,000 mg a day');
    expect(html).toContain('10th dose crosses limit');
  });
});
