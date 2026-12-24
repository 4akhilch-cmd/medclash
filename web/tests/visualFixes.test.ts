// Unit tests for visual fixes: shelf palette anti-collision, multi-ingredient pack strength, person order, US food wording, AI + graph score copy.
import { describe, expect, it } from 'vitest';
import { orderPeople } from '../src/components/HouseholdTabs';
import { assignShelfPalettes, primaryStrength } from '../src/components/MedicineArt';
import { localizeFoodTextForCountry, LOOK_STRINGS } from '../src/i18n/look';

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

  it('formats AI + graph score cleanly in en, hi, and te', () => {
    expect(LOOK_STRINGS.en.proofScoreLabel('37/40')).toBe('Blind test: AI + graph 37 of 40 right');
    expect(LOOK_STRINGS.hi.proofScoreLabel('37/40')).toBe('ब्लाइंड टेस्ट: AI + ग्राफ़ 40 में से 37 सही');
    expect(LOOK_STRINGS.te.proofScoreLabel('37/40')).toBe('బ్లైండ్ టెస్ట్: AI + గ్రాఫ్ 40లో 37 సరి');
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
});
