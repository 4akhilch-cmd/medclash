import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EMPTY_INSIGHTS, WhySummaryColumn } from '../src/components/GraphExplorer';
import { labelName, primaryStrength } from '../src/components/MedicineArt';
import { NutrientTotalsCard } from '../src/components/NutrientTotalsCard';
import { MAP_STRINGS } from '../src/i18n/medicineMap';
import { NUTRIENT_STRINGS } from '../src/i18n/nutrients';
import type { NutrientTotals } from '../src/nutrientTotals';

const D3: NutrientTotals['over'][number] = {
  ingredientKey: 'vitamind3',
  ingredient: 'Vitamin D3',
  displayUnit: 'mcg',
  limitNote: '',
  source: 'https://www.canada.ca/dri',
  products: [{ key: 'a', brand: 'Vitamin D3 5000 IU', mg: 0.125, dosesPerDay: 1 }],
  totalMg: 0.125,
  limitMg: 0.1,
  basis: 'daily',
} as never;

describe('vitamins on screen', () => {
  it.each(['en', 'hi', 'te'] as const)('shows the total and the limit in %s', (lang) => {
    const html = renderToStaticMarkup(
      createElement(NutrientTotalsCard, { nutrients: { over: [D3], within: [], unknown: [] }, lang })
    );
    expect(html).toContain('5,000 IU');
    expect(html).toContain('4,000 IU');
    expect(html).toContain(NUTRIENT_STRINGS[lang].advice);
  });

  it('shows nothing when no vitamin is shared or over', () => {
    const empty = createElement(NutrientTotalsCard, { nutrients: { over: [], within: [], unknown: [] }, lang: 'en' });
    expect(renderToStaticMarkup(empty)).toBe('');
  });

  it('labels packs in the unit printed on them', () => {
    expect(primaryStrength({ ingredients: [{ name: 'Vitamin D3', mg: 0.125 }] } as never)).toBe('5,000 IU');
    expect(labelName('A to Z NS Plus')).toBe('A to Z');
  });
});

describe('Why screen', () => {
  const show = (insights: typeof EMPTY_INSIGHTS) =>
    renderToStaticMarkup(createElement(WhySummaryColumn, { shared: [], insights, s: MAP_STRINGS.en, lang: 'en' }));

  it('never says "no clash" while the check is still running', () => {
    expect(show(EMPTY_INSIGHTS)).not.toContain(MAP_STRINGS.en.noClashRight);
  });

  it('never says "no clash" when a whole-list warning was found', () => {
    expect(show({ ...EMPTY_INSIGHTS, forKey: 'x', hasGroupRisk: true })).not.toContain(MAP_STRINGS.en.noClashRight);
    expect(show({ ...EMPTY_INSIGHTS, forKey: 'x' })).toContain(MAP_STRINGS.en.noClashRight);
  });
});
