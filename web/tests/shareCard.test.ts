import { describe, expect, it } from 'vitest';
import { buildShareCardModel, renderShareCardToCanvas } from '../src/shareCard';
import { STRINGS } from '../src/i18n';
import type { BrandSummary, ClashItem } from '../src/types';

const SAMPLE_BRANDS: BrandSummary[] = [
  {
    key: 'ecosprin75',
    name: 'Ecosprin 75',
    manufacturer: 'USV',
    form: 'Tablet',
    source: 'curated',
    ingredients: [{ name: 'Aspirin', mg: 75 }],
  },
  {
    key: 'brufen400',
    name: 'Brufen 400',
    manufacturer: 'Abbott',
    form: 'Tablet',
    source: 'curated',
    ingredients: [{ name: 'Ibuprofen', mg: 400 }],
  },
];

const SAMPLE_CLASH: ClashItem = {
  id: 'c1',
  clashKey: 'same_class:aspirin:ibuprofen',
  type: 'same_class',
  severity: 'major',
  title: 'Ecosprin 75 and Brufen 400 are both NSAIDs',
  summary: 'Two NSAIDs together increase GI bleeding risk.',
  detail: 'Aspirin and Ibuprofen both belong to NSAID.',
  brands: ['Ecosprin 75', 'Brufen 400'],
  brandKeys: ['ecosprin75', 'brufen400'],
  path: [
    { label: 'Brand', name: 'Ecosprin 75' },
    { rel: 'CONTAINS' },
    { label: 'Ingredient', name: 'Aspirin' },
    { rel: 'IN_CLASS' },
    { label: 'DrugClass', name: 'NSAID' },
    { rel: 'IN_CLASS', dir: 'in' },
    { label: 'Ingredient', name: 'Ibuprofen' },
    { rel: 'CONTAINS', dir: 'in' },
    { label: 'Brand', name: 'Brufen 400' },
  ],
  source: 'https://www.fda.gov/',
  cypher: 'MATCH ...',
  querySource: 'queries/same_class.cypher',
  params: { brands: ['ecosprin75', 'brufen400'] },
};

describe('WhatsApp PNG Share Card model & Round 5 hero copy', () => {
  it('builds a clean summary model with household, clashes, paths, and medical disclaimer', () => {
    const model = buildShareCardModel({
      personName: 'Grandpa',
      dateStr: '09 Dec 2026',
      brands: SAMPLE_BRANDS,
      foods: [{ key: 'grapefruitjuice', name: 'Grapefruit juice' }],
      clashes: [SAMPLE_CLASH],
      lang: 'en',
    });

    expect(model.personName).toBe('Grandpa');
    expect(model.medicinesLine).toContain('Ecosprin 75');
    expect(model.medicinesLine).toContain('Brufen 400');
    expect(model.foodsLine).toBe('Grapefruit juice');
    expect(model.majorCount).toBe(1);
    expect(model.moderateCount).toBe(0);
    expect(model.clashes).toHaveLength(1);
    expect(model.clashes[0]!.detail).toContain('NSAID');
    expect(model.clashes[0]!.detail).not.toContain('->');
    expect(model.disclaimer.toLowerCase()).toContain('information only, not medical advice');
    expect(model.disclaimer.toLowerCase()).not.toContain('safe');
    expect(model.filename).toBe('medclash-grandpa-summary.png');
  });

  it('includes brain-medicine warning row on the picture card and localizes US food labels', () => {
    const model = buildShareCardModel({
      personName: 'Grandpa',
      dateStr: '23 Dec 2026',
      brands: SAMPLE_BRANDS,
      foods: [{ key: 'dairy', name: 'Milk curd & dairy (calcium)' }],
      clashes: [],
      brain: {
        members: [
          { brand: 'Alprax 0.25', brandKey: 'alprax0.25', ingredient: 'Alprazolam' },
          { brand: 'Pregaba 75', brandKey: 'pregaba75', ingredient: 'Pregabalin' },
          { brand: 'Ultracet', brandKey: 'ultracet', ingredient: 'Tramadol' },
        ],
      },
      lang: 'en',
      country: 'us',
    });
    expect(model.clashes).toHaveLength(1);
    expect(model.clashes[0]).toMatchObject({
      severity: 'major',
      badge: 'Fall warning',
      title: 'Alprax 0.25 + Pregaba 75 + Ultracet',
    });
    expect(model.foodsLine).toBe('Dairy (milk, yogurt, cheese)');
  });

  it('includes the exact hero tagline in English', () => {
    expect(STRINGS.en.heroTagline).toBe(
      'Get an AI second opinion, then see what the medicine graph can prove.'
    );
  });

  it.each(['en', 'hi', 'te'] as const)(
    'rewords share card footer in %s so it reflects on-device checks + online AI opinion',
    (lang) => {
      const model = buildShareCardModel({
        personName: 'Mom',
        dateStr: '22 Dec 2026',
        brands: SAMPLE_BRANDS,
        foods: [],
        clashes: [],
        lang,
      });
      expect(model.footerBrand).not.toMatch(/100% in your browser|100% offline/i);
      expect(model.footerBrand).toContain('MedClash');
      expect(model.footerBrand).toMatch(/AI/i);
      if (lang === 'en') {
        expect(model.footerBrand.toLowerCase()).toContain('device');
        expect(model.footerBrand.toLowerCase()).toContain('online');
      } else if (lang === 'hi') {
        expect(model.footerBrand).toContain('डिवाइस');
        expect(model.footerBrand).toContain('ऑनलाइन');
      } else {
        expect(model.footerBrand).toContain('పరికరంలో');
        expect(model.footerBrand).toContain('ఆన్‌లైన్');
      }
    }
  );
});

describe('picture card drawing', () => {
  it('never draws a corner larger than half its box, which once painted curves over the whole card', () => {
    let start = { x: 0, y: 0 };
    const tooBig: number[] = [];
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_t, name) => {
        if (name === 'measureText') return (text: string) => ({ width: text.length * 11 });
        if (name === 'createLinearGradient') return () => ({ addColorStop: () => undefined });
        if (name === 'moveTo') return (x: number, y: number) => { start = { x, y }; };
        if (name === 'arcTo') {
          return (x1: number, y1: number, _x2: number, y2: number, r: number) => {
            const side = Math.max(Math.abs(x1 - start.x) + r, Math.abs(y2 - y1));
            if (r > side / 2 + 1 || r > 60) tooBig.push(r);
          };
        }
        return () => undefined;
      },
      set: () => true,
    });
    const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement;
    const model = buildShareCardModel({
      personName: 'Mom', dateStr: '23 Dec 2026', brands: SAMPLE_BRANDS, foods: [], clashes: [SAMPLE_CLASH], lang: 'en',
    });
    renderShareCardToCanvas(canvas, model);
    expect(tooBig).toEqual([]);
    expect(canvas.height).toBeGreaterThan(700);
  });
});
