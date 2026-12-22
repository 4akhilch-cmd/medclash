// Tests for MC-H1b critic fixes (items a-g across en/hi/te and India/US).
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HouseholdTabs } from '../src/components/HouseholdTabs';
import { ResultsSummaryBar } from '../src/components/ResultsSummaryBar';
import { ResultsTabs } from '../src/components/ResultsTabs';
import { ScopeNotes } from '../src/components/ScopeNotes';
import { TimetableView } from '../src/components/TimetableView';
import { WhyGraphCompare } from '../src/components/WhyGraphCompare';
import { dayScheduleWarnings, dayTimeLabel } from '../src/dayTotals';
import { buildWhatsAppSummary, formatPlainPathText } from '../src/doctorSheet';
import { localizePersonName, scheduleSlotLabel, STRINGS, type Lang } from '../src/i18n';
import { localizeSampleDose } from '../src/i18n/daySchedule';
import { buildShareCardModel } from '../src/shareCard';
import type { BrandSummary, ClashItem, PersonItem, SaferSwapItem, TimetableResult } from '../src/types';

const LANGS: readonly Lang[] = ['en', 'hi', 'te'];

const SAMPLE_PEOPLE: PersonItem[] = [
  { name: 'Grandpa', age: 72, brands: [{ key: 'ecosprin75', name: 'Ecosprin 75' }] },
  { name: 'Mom', age: 64, brands: [{ key: 'dolo650', name: 'Dolo 650' }] },
  { name: 'Dad', age: 67, brands: [{ key: 'atorva10', name: 'Atorva 10' }] },
];

const SAMPLE_TIMETABLE: TimetableResult = {
  person: 'Mom',
  empty: false,
  feasible: true,
  conflicts: [],
  slots: {
    empty_stomach: [],
    breakfast: [
      {
        brandKey: 'dolo650',
        brandName: 'Dolo 650',
        ingredients: ['Paracetamol'],
        dose: '1 tab 4 times daily for fever',
        dosesPerDay: 4,
        unitsPerTime: 1,
        ingredientDoses: [{ key: 'paracetamol', name: 'Paracetamol', mg: 650, maxDailyMg: 4000 }],
        rules: [{ rule: 'Standard morning slot', path: 'Mom -> Dolo 650', source: '' }],
      },
    ],
    lunch: [],
    evening: [],
    bedtime: [],
  },
  cypher: 'MATCH ...',
  querySource: 'queries/timetable.cypher',
  elapsedMs: 1,
};

const SAMPLE_BRANDS: BrandSummary[] = [
  {
    key: 'dolo650',
    name: 'Dolo 650',
    manufacturer: 'Micro Labs',
    form: 'Tablet',
    source: 'CDSCO',
    ingredients: [{ name: 'Paracetamol', mg: 650 }],
  },
];

const SAMPLE_CLASH: ClashItem = {
  id: 'dup1',
  clashKey: 'dup:paracetamol',
  type: 'duplicate_ingredient',
  severity: 'major',
  title: 'Dolo 650 and Sinarest both contain Paracetamol',
  summary: 'Both contain Paracetamol.',
  detail: '4,100 mg/day',
  brands: ['Dolo 650', 'Sinarest'],
  brandKeys: ['dolo650', 'sinarest'],
  source: 'https://www.fda.gov/drugs/information-drug-class/acetaminophen-information',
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
};

const SAMPLE_SWAP: SaferSwapItem = {
  forBrand: 'Voveran 50',
  forBrandKey: 'voveran50',
  swapBrand: 'Dolo 650',
  swapBrandKey: 'dolo650',
  ingredient: 'Paracetamol',
  drugClass: 'Analgesic',
  condition: 'Pain',
  reason: 'Also used for Pain.',
  cypher: 'MATCH ...',
  querySource: 'queries/safer_swap.cypher',
  params: {},
};

describe('MC-H1b critic fixes', () => {
  it('a. translates household names (display only), sample doses, scope notes, skip link, and removes NOT EXISTS jargon', () => {
    expect(localizePersonName('Grandpa', 'hi')).toBe('दादाजी');
    expect(localizePersonName('Mom', 'hi')).toBe('माँ');
    expect(localizePersonName('Dad', 'hi')).toBe('पापा');
    expect(localizePersonName('Grandpa', 'te')).toBe('తాతయ్య');
    expect(localizePersonName('Mom', 'te')).toBe('అమ్మ');
    expect(localizePersonName('Dad', 'te')).toBe('నాన్న');
    expect(localizePersonName('Grandpa', 'en')).toBe('Grandpa');

    for (const lang of ['hi', 'te'] as const) {
      const tabsHtml = renderToStaticMarkup(
        createElement(HouseholdTabs, {
          t: STRINGS[lang],
          lang,
          people: SAMPLE_PEOPLE,
          activePerson: 'Mom',
          onSelect: () => undefined,
        })
      );
      expect(tabsHtml).not.toMatch(/\b(Grandpa|Mom|Dad)\b/);
      expect(tabsHtml).toContain(localizePersonName('Mom', lang));

      const ttHtml = renderToStaticMarkup(
        createElement(TimetableView, { timetable: SAMPLE_TIMETABLE, lang, country: 'in' })
      );
      expect(ttHtml).toContain(localizePersonName('Mom', lang));
      expect(ttHtml).not.toContain('1 tab 4 times daily for fever');
      expect(ttHtml).toContain(localizeSampleDose('1 tab 4 times daily for fever', lang));

      const scopeHtml = renderToStaticMarkup(createElement(ScopeNotes, { lang }));
      expect(scopeHtml).not.toContain('Clinical scope and limitations');
      expect(scopeHtml).toContain(`lang="${lang}"`);

      expect(STRINGS[lang].skipToMain).not.toBe('Skip to main content');

      const card = buildShareCardModel({
        personName: 'Grandpa',
        dateStr: '23 Dec 2026',
        brands: SAMPLE_BRANDS,
        foods: [],
        clashes: [],
        lang,
      });
      expect(card.personName).toBe(localizePersonName('Grandpa', lang));
      expect(card.filename).toBe('medclash-grandpa-summary.png');

      const wa = buildWhatsAppSummary({
        personName: 'Mom',
        dateStr: '23 Dec 2026',
        brands: SAMPLE_BRANDS,
        foods: [],
        clashes: [SAMPLE_CLASH],
        swaps: [],
        timetable: SAMPLE_TIMETABLE,
        lang,
        country: 'in',
      });
      expect(wa).toContain(localizePersonName('Mom', lang));
    }

    const whyHtml = renderToStaticMarkup(
      createElement(WhyGraphCompare, {
        clashes: [SAMPLE_CLASH],
        swaps: [SAMPLE_SWAP],
        elapsedMs: 2.1,
        lang: 'en',
      })
    );
    expect(whyHtml).not.toContain('NOT EXISTS');
  });

  it('b. hides clash count and "Checked in" timing while checking / switching country', () => {
    const summaryChecking = renderToStaticMarkup(
      createElement(ResultsSummaryBar, {
        t: STRINGS.en,
        lang: 'en',
        checking: true,
        majorCount: 0,
        moderateCount: 0,
        swapCount: 0,
        elapsedMs: 0,
        hasCabinet: true,
        showWhyGraph: false,
        onToggleWhyGraph: () => undefined,
      })
    );
    expect(summaryChecking).toContain('data-testid="summary-checking"');
    expect(summaryChecking).not.toContain('Checked on your device');

    const tabsChecking = renderToStaticMarkup(
      createElement(ResultsTabs, {
        t: STRINGS.en,
        activeTab: 'checker',
        clashCount: null,
        onSelect: () => undefined,
        actions: null,
      })
    );
    expect(tabsChecking).not.toContain('view-tab-count');
  });

  it('c. drops Chai from US breakfast slot and Hindi/Telugu from US search hint', () => {
    expect(scheduleSlotLabel('breakfast', 'en', 'us')).toBe('Breakfast (08:30)');
    expect(scheduleSlotLabel('breakfast', 'en', 'in')).toBe('Breakfast / Chai (08:30)');
    expect(dayTimeLabel('breakfast', 'en', 'us')).toBe('Breakfast (08:30)');
    expect(scheduleSlotLabel('breakfast', 'hi', 'us')).not.toContain('चाय');
    expect(scheduleSlotLabel('breakfast', 'te', 'us')).not.toContain('టీ');

    const waUs = buildWhatsAppSummary({
      personName: 'Mom',
      dateStr: '23 Dec 2026',
      brands: SAMPLE_BRANDS,
      foods: [],
      clashes: [],
      swaps: [],
      timetable: SAMPLE_TIMETABLE,
      lang: 'en',
      country: 'us',
    });
    expect(waUs).toContain('Breakfast (08:30)');
    expect(waUs).not.toContain('Chai');
    expect(dayScheduleWarnings(SAMPLE_TIMETABLE, 'en', 'us')).toEqual([]);

    for (const lang of LANGS) {
      expect(STRINGS[lang].smartSearchLabelUs).not.toMatch(/Hindi|Telugu|हिंदी|तेलुगु|హిందీ|తెలుగు/i);
    }
  });

  it('d. formats plain doctor-sheet arrows and provides translated plain-word table headings', () => {
    expect(formatPlainPathText(SAMPLE_CLASH.path, 'en')).toBe(
      'Dolo 650 → contains → Paracetamol ← contains ← Sinarest'
    );
    for (const lang of LANGS) {
      const plain = formatPlainPathText(SAMPLE_CLASH.path, lang);
      expect(plain).not.toMatch(/-\[|\]->|<-\[/);
      expect(plain).toContain('→');
      expect(plain).toContain('←');

      const t = STRINGS[lang];
      expect(t.sheetColTime.length).toBeGreaterThan(1);
      expect(t.sheetColMedicines.length).toBeGreaterThan(1);
      expect(t.sheetColTimingNote).not.toMatch(/Graph Rule/i);
    }
  });

  it('f & g. explains why the graph matters on the 37/40 badge and specifies "Graph works offline" in en/hi/te', () => {
    for (const lang of LANGS) {
      const t = STRINGS[lang];
      expect(t.heroProofScore).toBe('37/40');
      expect(t.heroProofDetail).toMatch(/36.*26/);
      expect(t.heroProofDetail).not.toMatch(/\bsafe\b/i);
    }
    expect(STRINGS.en.heroProofDetail).toContain('only the graph shows the proof');
    expect(STRINGS.en.worksOffline).toBe('Graph works offline');
    expect(STRINGS.hi.worksOffline).toContain('ग्राफ़');
    expect(STRINGS.te.worksOffline).toContain('గ్రాఫ్');
  });
});
