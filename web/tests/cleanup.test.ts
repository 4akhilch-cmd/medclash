import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { askCaregiverInBrowser } from '../src/caregiverAsk';
import { buildSwapRefusal, swapRefusalText } from '../src/clinicalSafety';
import { formatSourceTitle } from '../src/components/ClashSources';
import { pairDetail, pairStateLabel } from '../src/coverageDetail';
import { bootNodeDb } from '../src/db';
import { localizeClash, localizeSwapReason, type Lang } from '../src/i18n';
import { CLASH_CARD_STRINGS } from '../src/i18n/clashCard';
import { COVERAGE_STRINGS } from '../src/i18n/coverage';
import { extractBrandCandidatesFromText } from '../src/ocrBrandMatch';
import { buildPairMatrix } from '../src/pairMatrix';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmBytes = fs.readFileSync(
  path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm')
);

const LANGS: readonly Lang[] = ['en', 'hi', 'te'];

describe('MC-H1 app cleanup regressions', () => {
  const inDb = bootNodeDb(wasmBytes, undefined, 'in');
  const usDb = bootNodeDb(wasmBytes, undefined, 'us');

  it('1. clamps OCR brand candidate scores to <= 1.0 (never > 100%)', () => {
    for (const text of ['Dolo 650', 'Sinarest', 'Ecosprin 75', 'Telma 40']) {
      const hits = extractBrandCandidatesFromText(text, inDb, 8);
      expect(hits.length).toBeGreaterThan(0);
      for (const hit of hits) {
        expect(hit.score).toBeGreaterThanOrEqual(0);
        expect(hit.score).toBeLessThanOrEqual(1);
      }
    }
  });

  it('2. shows real daily dose math (650 mg × 4 + 500 mg × 3) in en/hi/te instead of "per combined dose"', () => {
    const inMom = inDb.checkCabinet(['dolo650', 'sinarest', 'pan40'], [], 'Mom');
    const inDup = inMom.clashes.find((c) => c.type === 'duplicate_ingredient')!;
    expect(inDup.detail).toContain('650 mg × 4 + 500 mg × 3');
    expect(inDup.detail).not.toContain('per combined dose');

    const usMom = usDb.checkCabinet(['tylenolextrastrength500', 'nyquilseverecoldflu'], [], 'Mom');
    const usDup = usMom.clashes.find((c) => c.type === 'duplicate_ingredient')!;
    expect(usDup.detail).toMatch(/\d+ mg × \d+ \+ \d+ mg × \d+/);
    expect(usDup.detail).not.toContain('per combined dose');

    for (const lang of LANGS) {
      const loc = localizeClash(inDup, lang);
      expect(loc.detail).toContain('650 mg × 4 + 500 mg × 3');
      expect(loc.detail).toContain('4,100');
      const breakdownLine = CLASH_CARD_STRINGS[lang].doseBreakdown('650 mg × 4 + 500 mg × 3');
      expect(breakdownLine).toContain('650 mg × 4 + 500 mg × 3');
    }
  });

  it('3. keeps raw Cypher, query paths, and raw URLs out of caregiver assistant & swap copy in en/hi/te', () => {
    const mem = askCaregiverInBrowser('Mom started Crocin Cold & Flu', inDb);
    expect(mem.headline).not.toMatch(/\[:TAKES\]|Relate WASM|NOT EXISTS|queries\//i);
    expect(mem.headline).toContain('Crocin Cold & Flu');

    const check = askCaregiverInBrowser('Can Grandpa take Brufen for knee pain?', inDb);
    expect(check.headline).not.toMatch(/Relate|Cypher|\d+\s*ms|queries\//i);

    const dad = inDb.checkCabinet(['plavix75', 'omez20'], []);
    const firstSwap = dad.swaps[0];
    if (firstSwap) {
      for (const lang of LANGS) {
        const reason = localizeSwapReason(firstSwap, lang);
        expect(reason).not.toMatch(/NOT EXISTS|Relate|queries\//i);
      }
    }

    const refusal = buildSwapRefusal({ high_risk: true, anticoagulant: true, triggers: ['Apixaban'] })!;
    for (const lang of LANGS) {
      const text = swapRefusalText(refusal, lang);
      expect(text).toContain('Apixaban');
      expect(text).not.toMatch(/queries\/|\.cypher|\bsafe\b/i);
      const label = formatSourceTitle(
        'https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=Aspirin',
        CLASH_CARD_STRINGS[lang].sourceTitles
      );
      expect(label).not.toMatch(/^https?:\/\//i);
      expect(label).toContain('Aspirin');
    }
  });

  it('4. formats refused and missing-data coverage labels cleanly in en/hi/te without "no clash"', () => {
    const keys = ['telma40', 'lasix40'];
    const brands = inDb.getBrandsByKeys(keys);
    const { clashes, swapRefusal } = inDb.checkCabinet(keys, []);
    const cell = buildPairMatrix(brands, clashes, swapRefusal).pairs[0]!;
    expect(cell.state).toBe('limited');

    for (const lang of LANGS) {
      const s = COVERAGE_STRINGS[lang];
      const stateLabel = pairStateLabel(cell, s);
      const detail = pairDetail(cell, s);
      expect(stateLabel).not.toBe(s.state.none);
      expect(detail).toContain('Telmisartan');
      expect(detail).toContain('Furosemide');
      expect(s.uncheckedNotice(1, 1)).toMatch(/1/);
    }
  });
});
