// Fast unit tests for the read-twice verdict rules, look-alike scoring, and scan i18n copy.
import { describe, expect, it } from 'vitest';
import { resolveScanLang, SCAN_STRINGS } from '../src/i18n/scan';
import { matchIngredientsFromOcr } from '../src/ocrIngredients';
import { lookAlikeScore, ONE_SLIP_AWAY } from '../src/ocrLookAlikes';
import { buildCatalogue } from '../src/ocrNameMatch';
import { brandNameParts } from '../src/ocrNameTokens';
import type { OcrBrandMatch, OcrReading, StripReadings } from '../src/ocrTypes';
import { judgeScan } from '../src/ocrVerdict';
import type { BrandSummary, IngredientBrandGroup } from '../src/types';

function brand(key: string, name: string, ingredient: string, mg?: number): BrandSummary {
  return {
    key,
    name,
    manufacturer: 'Test',
    form: 'tablet',
    source: 'test',
    ingredients: [{ name: ingredient, mg: mg ?? null }],
    popular: 1,
  };
}

function readingFrom(words: { text: string; conf?: number; x0?: number; x1?: number; line?: number }[]): OcrReading {
  const mapped = words.map((w, i) => ({
    text: w.text,
    confidence: w.conf ?? 92,
    box: { x0: w.x0 ?? i * 110, y0: 40, x1: w.x1 ?? i * 110 + 95, y1: 90 },
    line: w.line ?? 0,
  }));
  return { text: mapped.map((w) => w.text).join(' '), words: mapped };
}

function stripFrom(r0: OcrReading, r1: OcrReading): StripReadings {
  return { width: 900, height: 420, rotation: 0, readings: [r0, r1] };
}

const CATALOGUE = buildCatalogue([
  brand('dolo650', 'Dolo 650', 'Paracetamol', 650),
  brand('ecosprin75', 'Ecosprin 75', 'Aspirin', 75),
  brand('ecosprin150', 'Ecosprin 150', 'Aspirin', 150),
  brand('ecosprin-av75', 'Ecosprin-AV 75', 'Aspirin', 75),
  brand('telma40', 'Telma 40', 'Telmisartan', 40),
  brand('telmah', 'Telma H', 'Telmisartan', 40),
  brand('pan-d', 'Pan-D', 'Pantoprazole', 40),
  brand('lr', 'LR', 'Levocetirizine', 5),
  brand('eliquis5', 'Eliquis 5', 'Apixaban', 5),
  brand('eliquis25', 'Eliquis 2.5', 'Apixaban', 2.5),
]);

describe('lookAlikeScore and read-twice judgeScan rules', () => {
  it('never treats an unrelated two-letter brand (LR) as a suffix look-alike', () => {
    expect(lookAlikeScore(brandNameParts('Dolo 650'), brandNameParts('LR'), true)).toBeLessThan(0.5);
    expect(lookAlikeScore(brandNameParts('Ecosprin 75'), brandNameParts('LR'), true)).toBeLessThan(0.5);
  });

  it('catches real short suffixes (Ecosprin 75 vs Ecosprin-AV 75) when words are spaced apart', () => {
    const spaced = lookAlikeScore(brandNameParts('Ecosprin 75'), brandNameParts('Ecosprin-AV 75'), false);
    const tight = lookAlikeScore(brandNameParts('Ecosprin 75'), brandNameParts('Ecosprin-AV 75'), true);
    expect(spaced).toBe(ONE_SLIP_AWAY);
    expect(tight).toBeLessThan(ONE_SLIP_AWAY);
  });

  it('flags directional dropped digits (Eliquis 5 could be 2.5, but Eliquis 2.5 is not 5)', () => {
    expect(lookAlikeScore(brandNameParts('Eliquis 5'), brandNameParts('Eliquis 2.5'), true)).toBe(ONE_SLIP_AWAY);
    expect(lookAlikeScore(brandNameParts('Eliquis 2.5'), brandNameParts('Eliquis 5'), true)).toBeLessThan(0.7);
  });

  it('verifies Dolo 650 and Eliquis 2.5 when both readings agree clearly', () => {
    const dolo = readingFrom([{ text: 'DOLO-650' }]);
    const doloRes = judgeScan({ strip: stripFrom(dolo, dolo), matches: [[], []], catalogue: CATALOGUE });
    expect(doloRes).toHaveLength(1);
    expect(doloRes[0]!.state).toBe('verified');
    expect(doloRes[0]!.options[0]!.key).toBe('dolo650');

    const eliq = readingFrom([{ text: 'ELIQUIS', x0: 40, x1: 200 }, { text: '2.5', x0: 215, x1: 280 }]);
    const eliqRes = judgeScan({ strip: stripFrom(eliq, eliq), matches: [[], []], catalogue: CATALOGUE });
    expect(eliqRes).toHaveLength(1);
    expect(eliqRes[0]!.state).toBe('verified');
    expect(eliqRes[0]!.options[0]!.key).toBe('eliquis25');
  });

  it('keeps Eliquis 5, unlisted strengths, disagreements, and faint prints in Please confirm', () => {
    const eliq5 = readingFrom([{ text: 'ELIQUIS', x0: 40, x1: 200 }, { text: '5', x0: 215, x1: 250 }]);
    const r1 = judgeScan({ strip: stripFrom(eliq5, eliq5), matches: [[], []], catalogue: CATALOGUE });
    expect(r1[0]!.state).toBe('confirm');
    expect(r1[0]!.reason).toBe('lookAlike');

    const dolo500 = readingFrom([{ text: 'DOLO-500' }]);
    const r2 = judgeScan({ strip: stripFrom(dolo500, dolo500), matches: [[], []], catalogue: CATALOGUE });
    expect(r2.every((m) => m.state !== 'verified')).toBe(true);

    const faint = readingFrom([{ text: 'DOLO-650', conf: 40 }]);
    const r3 = judgeScan({ strip: stripFrom(faint, faint), matches: [[], []], catalogue: CATALOGUE });
    expect(r3[0]!.state).toBe('confirm');
    expect(r3[0]!.reason).toBe('faint');
  });

  it('rejects short packaging stopwords like "and" from fuzzy-matching Pan-D', () => {
    const r = readingFrom([{ text: 'Aspirin' }, { text: 'and' }, { text: 'Atorvastatin' }]);
    const res = judgeScan({ strip: stripFrom(r, r), matches: [[], []], catalogue: CATALOGUE });
    expect(res).toHaveLength(0);
  });

  it('ignores very low-confidence noise words and low-confidence 2-letter matches like LR', () => {
    const noise = readingFrom([
      { text: 'Pan-D', conf: 20 },
      { text: 'Lr', conf: 45 },
    ]);
    const res = judgeScan({ strip: stripFrom(noise, noise), matches: [[], []], catalogue: CATALOGUE });
    expect(res).toHaveLength(0);
  });

  it('prefers a corroborated active-ingredient reading over a single weak fuzzy brand guess', () => {
    const r0 = readingFrom([{ text: 'Rosuvastatin', conf: 95 }, { text: '20mg', conf: 90 }]);
    const r1 = readingFrom([{ text: 'Rosuvastatin', conf: 92 }, { text: 'sand', conf: 50 }]);
    const rosuBrand = brand('rosuvas10', 'Rosuvas 10', 'Rosuvastatin', 10);
    const ingMatch: OcrBrandMatch = {
      brand: rosuBrand,
      score: 0.98,
      matchedText: 'Rosuvastatin',
      matchKind: 'ingredient',
      matchedIngredient: 'Rosuvastatin',
      alternatives: [rosuBrand],
    };
    const res = judgeScan({ strip: stripFrom(r0, r1), matches: [[ingMatch], [ingMatch]], catalogue: CATALOGUE });
    expect(res).toHaveLength(1);
    expect(res[0]!.state).toBe('confirm');
    expect(res[0]!.reason).toBe('ingredientOnly');
    expect(res[0]!.ingredient).toBe('Rosuvastatin');
  });

  it('drops shorter shadowed ingredient substrings (ofloxacin inside ciprofloxacin)', () => {
    const groups: IngredientBrandGroup[] = [
      { key: 'ofloxacin', name: 'Ofloxacin', brands: [brand('oflox', 'Oflox 200', 'Ofloxacin', 200)] },
      { key: 'ciprofloxacin', name: 'Ciprofloxacin', brands: [brand('cifran', 'Cifran 250', 'Ciprofloxacin', 250)] },
    ];
    const hits = matchIngredientsFromOcr('Tabulettae Ciprofloxacini 250 mg', groups, 5);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.matchedIngredient).toBe('Ciprofloxacin');
  });
});

describe('scan i18n strings (en, hi, te)', () => {
  it('provides complete localized strings with no "safe" claims and a medical disclaimer', () => {
    expect(resolveScanLang('hi')).toBe('hi');
    expect(resolveScanLang('te')).toBe('te');
    expect(resolveScanLang('fr')).toBe('en');

    for (const lang of ['en', 'hi', 'te'] as const) {
      const s = SCAN_STRINGS[lang];
      expect(s.privacyBadge.length).toBeGreaterThan(10);
      expect(s.badgeVerified.length).toBeGreaterThan(2);
      expect(s.badgeConfirm.length).toBeGreaterThan(2);
      expect(s.badgeCantRead.length).toBeGreaterThan(2);
      expect(s.medicalNote.length).toBeGreaterThan(10);
      const allText = [s.modalSubtitle, s.addedNoClashLine('Dolo 650'), s.medicalNote, s.unverifiedRule].join(' ');
      expect(/\bsafe\b/i.test(allText)).toBe(false);
    }
  });
});
