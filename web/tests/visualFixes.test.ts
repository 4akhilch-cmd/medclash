// Unit tests for visual fixes: shelf palette anti-collision, multi-ingredient pack strength, person order, US food wording, AI + graph score copy.
import { SHELF_TEST_STRINGS } from '../src/i18n/shelfTest';
import { describe, expect, it } from 'vitest';
import { orderPeople } from '../src/components/HouseholdTabs';
import { assignShelfPalettes, labelFontSize, labelName, primaryStrength } from '../src/components/MedicineArt';
import { localizeFoodTextForCountry } from '../src/i18n/look';
import { SEARCH_STRINGS } from '../src/i18n/search';

describe('visual fixes', () => {
  it('assigns distinct colours to neighbouring packs and avoids 3 blue packs for US Mom', () => {
    const usMom = [
      'Tylenol Extra Strength 500',
      'NyQuil Severe Cold & Flu',
      'Synthroid 50',
      'Tums Regular Strength 500',
    ];
    const palettes = assignShelfPalettes(usMom);
    expect(new Set(palettes.map((p) => p.main)).size).toBe(4);
    for (let i = 1; i < palettes.length; i++) {
      expect(palettes[i]!.main).not.toBe(palettes[i - 1]!.main);
    }

    const repeats = assignShelfPalettes(['A', 'A', 'A', 'A', 'A', 'A', 'A', 'A']);
    for (let i = 1; i < repeats.length; i++) {
      expect(repeats[i]!.main).not.toBe(repeats[i - 1]!.main);
    }
  });

  it('shows warning-ingredient strength or no strength on multi-ingredient packs (Sinarest never shows 10 mg)', () => {
    const sinarest = {
      ingredients: [
        { name: 'Chlorpheniramine', mg: 2 },
        { name: 'Paracetamol', mg: 500 },
        { name: 'Phenylephrine', mg: 10 },
      ],
    };
    expect(primaryStrength(sinarest, ['Paracetamol'])).toBe('500 mg');
    expect(primaryStrength(sinarest, ['Acetaminophen'])).toBe('500 mg');
    expect(primaryStrength(sinarest, ['Acetaminophen (paracetamol)'])).toBe('500 mg');
    expect(primaryStrength(sinarest, [])).toBe('');
    expect(primaryStrength(sinarest, ['Ibuprofen'])).toBe('');
    expect(primaryStrength(sinarest, ['Paracetamol'])).not.toBe('10 mg');

    const synthroid = { ingredients: [{ name: 'Levothyroxine', mg: 0.05 }] };
    expect(primaryStrength(synthroid, [])).toBe('50 mcg');
  });

  it('orders household members as Mom, Dad, Grandpa', () => {
    const ordered = orderPeople([
      { name: 'Grandpa', age: 72, brands: [] },
      { name: 'Dad', age: 67, brands: [] },
      { name: 'Mom', age: 64, brands: [] },
    ]);
    expect(ordered.map((p) => p.name)).toEqual(['Mom', 'Dad', 'Grandpa']);
  });

  it('asks the plain question on the home button, and the panel keeps the test limits, in en, hi, and te', () => {
    expect(SHELF_TEST_STRINGS.en.chip).toBe('Why not just ask an AI?');
    for (const s of Object.values(SHELF_TEST_STRINGS)) {
      expect(s.lead).toMatch(/59/);
      expect(s.lead).toMatch(/39/);
      expect(s.fine).toMatch(/Gemini/);
      expect(s.range(37, 38, 39)).toMatch(/37.*38|39.*37.*38/);
    }
  });

  it('replaces Indian dairy wording with US food wording in US mode', () => {
    const us = localizeFoodTextForCountry(
      'Spaced ≥ 4h from Milk curd & dairy (calcium): Calcium in milk curd and paneer binds levothyroxine.',
      'en',
      'us'
    );
    expect(us).toContain('Dairy (milk, yogurt, cheese)');
    expect(us).not.toMatch(/curd|paneer/i);
  });

  it('formats US bottle labels cleanly without slashes or clipped words', () => {
    expect(labelName('Percocet 5/325')).toBe('Percocet');
    expect(labelName('Norvasc 5')).toBe('Norvasc');
    expect(labelName('Motrin IB 200')).toBe('Motrin IB');
    expect(labelName('Benadryl Allergy Liqui-Gels 25')).toBe('Benadryl');
    expect(labelName('Amoxicillin/Clavulanate 875/125')).not.toContain('/');
    expect(labelFontSize('Norvasc', 26, 124)).toBeLessThanOrEqual(24);
    expect(labelFontSize('Percocet', 19, 90)).toBeLessThanOrEqual(16);
  });

  it('provides search and shelf switching strings in en, hi and te', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      expect(SEARCH_STRINGS[lang].searching.length).toBeGreaterThan(2);
      expect(SEARCH_STRINGS[lang].switchingShelf.length).toBeGreaterThan(4);
    }
  });
});
