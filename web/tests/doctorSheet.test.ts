import { describe, expect, it } from 'vitest';
import { buildWhatsAppSummary, formatPathText } from '../src/doctorSheet';
import type { BrandSummary, ClashItem } from '../src/types';

describe('Doctor Visit Sheet formatting & WhatsApp export', () => {
  it('formats graph paths cleanly as text', () => {
    const txt = formatPathText([
      { label: 'Brand', name: 'Brufen 400' },
      { rel: 'CONTAINS' },
      { label: 'Ingredient', name: 'Ibuprofen' },
      { rel: 'IN_CLASS' },
      { label: 'DrugClass', name: 'NSAID' },
    ]);
    expect(txt).toBe('Brufen 400 -[CONTAINS]-> Ibuprofen -[IN_CLASS]-> NSAID');
  });

  it('builds a complete WhatsApp text summary with medicines, paths, sources, questions, and disclaimer', () => {
    const brands: BrandSummary[] = [
      {
        key: 'dolo650',
        name: 'Dolo 650',
        manufacturer: 'Micro Labs',
        form: 'Tablet',
        source: 'CDSCO',
        ingredients: [{ name: 'Paracetamol', mg: 650 }],
      },
      {
        key: 'sinarest',
        name: 'Sinarest',
        manufacturer: 'Centaur',
        form: 'Tablet',
        source: 'CDSCO',
        ingredients: [{ name: 'Paracetamol', mg: 500 }],
      },
    ];
    const clashes: ClashItem[] = [
      {
        id: 'dup1',
        type: 'duplicate_ingredient',
        severity: 'major',
        title: 'Duplicate Paracetamol',
        summary: 'Both contain Paracetamol.',
        detail: '1150 mg combined.',
        brands: ['Dolo 650', 'Sinarest'],
        brandKeys: ['dolo650', 'sinarest'],
        source: 'FDA OTC Monograph',
        path: [
          { label: 'Brand', name: 'Dolo 650' },
          { rel: 'CONTAINS' },
          { label: 'Ingredient', name: 'Paracetamol' },
          { rel: 'CONTAINS_REV' },
          { label: 'Brand', name: 'Sinarest' },
        ],
        cypher: 'MATCH ...',
        querySource: 'queries/duplicate_ingredient.cypher',
        params: {},
        clashKey: 'dup:paracetamol',
      },
    ];

    const outEn = buildWhatsAppSummary({
      personName: 'Mom',
      dateStr: '09 Dec 2026',
      brands,
      foods: [],
      clashes,
      swaps: [],
      lang: 'en',
    });

    expect(outEn).toContain('Mom');
    expect(outEn).toContain('09 Dec 2026');
    expect(outEn).toContain('Dolo 650 (Paracetamol 650 mg)');
    expect(outEn).toContain('Dolo 650 -[CONTAINS]-> Paracetamol <-[CONTAINS]- Sinarest');
    expect(outEn).toContain('FDA OTC Monograph');
    expect(outEn).toContain('Information only, not medical advice.');

    const outHi = buildWhatsAppSummary({
      personName: 'Mom',
      dateStr: '09 Dec 2026',
      brands,
      foods: [],
      clashes,
      swaps: [],
      lang: 'hi',
    });
    expect(outHi).toContain('केवल जानकारी के लिए, चिकित्सकीय सलाह नहीं।');
  });
});
