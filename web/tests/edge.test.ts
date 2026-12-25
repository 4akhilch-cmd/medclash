// Unit tests for MC-EDGE: hero two-card action strip, Why tab Run live button & trust fixes, and US rounded apothecary frame.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Alcove, archPath, EmptyAlcove, nichePath, usFramePath } from '../src/components/Alcove';
import { HeroActionStrip } from '../src/components/HeroActionStrip';
import { HeroStrip } from '../src/components/HeroStrip';
import { EMPTY_INSIGHTS, WhySummaryColumn } from '../src/components/WhySummaryColumn';
import { buildWhySources } from '../src/hooks/useWhyInsights';
import { STRINGS, type Lang } from '../src/i18n';
import { CLASH_CARD_STRINGS } from '../src/i18n/clashCard';
import { MAP_STRINGS } from '../src/i18n/medicineMap';
import { NOTE_AI_STRINGS } from '../src/i18n/noteAi';
import { SHELF_TEST_STRINGS } from '../src/i18n/shelfTest';
import type { BrandSummary, ClashItem } from '../src/types';

const SAMPLE_BRAND: BrandSummary = {
  key: 'tylenolextrastrength500',
  name: 'Tylenol Extra Strength 500',
  manufacturer: 'Kenvue',
  form: 'tablet',
  source: 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=acetaminophen',
  ingredients: [{ name: 'Acetaminophen', mg: 500 }],
};

const SAMPLE_CLASH: ClashItem = {
  id: 'dup:tylenol+nyquil',
  clashKey: 'dup:acetaminophen',
  type: 'duplicate_ingredient',
  severity: 'major',
  title: 'Tylenol Extra Strength 500 + NyQuil Severe Cold & Flu',
  summary: 'Both contain acetaminophen.',
  detail: '',
  brands: ['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu'],
  brandKeys: ['tylenolextrastrength500', 'nyquilseverecoldflu'],
  source: 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=acetaminophen',
  path: [
    { label: 'Brand', name: 'Tylenol Extra Strength 500' },
    { rel: 'CONTAINS', dir: 'out' },
    { label: 'Ingredient', name: 'Acetaminophen' },
  ],
  cypher: '',
  querySource: '',
  params: {},
};

describe('MC-EDGE item 1: two-card hero action strip', () => {
  it.each(['en', 'hi', 'te'] as const)('renders both proof and hospital note cards in %s with preserved test ids', (lang: Lang) => {
    const html = renderToStaticMarkup(
      createElement(HeroActionStrip, {
        lang,
        compareOpen: false,
        onToggleCompare: () => {},
        onTryNote: () => {},
      })
    );
    expect(html).toContain('data-testid="hero-action-strip"');
    expect(html).toContain('data-testid="ai-vs-graph-btn"');
    expect(html).toContain('data-testid="hero-try-note-btn"');
    expect(html).toContain(SHELF_TEST_STRINGS[lang].promoTitle);
    expect(html).toContain(SHELF_TEST_STRINGS[lang].promoSub);
    expect(html).toContain(NOTE_AI_STRINGS[lang].promoTitle);
    expect(html).toContain(NOTE_AI_STRINGS[lang].promoSub);
    expect(html).toContain('Zocor 40 + Norvasc 5');
    expect(html).toMatch(/27.*30/);
    expect(html).toMatch(/36.*37/);
    expect(html.toLowerCase()).not.toContain('safe');
  });

  it('keeps HeroStrip chips working when not promoted to hero, and avoids duplicate test ids when promoted', () => {
    const standalone = renderToStaticMarkup(
      createElement(HeroStrip, {
        t: STRINGS.en,
        lang: 'en',
        showDemoButton: true,
        onStartTour: () => {},
        onTryNote: () => {},
        onToggleCompare: () => {},
      })
    );
    expect(standalone).toContain('data-testid="ai-vs-graph-btn"');
    expect(standalone).toContain('data-testid="try-note-btn"');
    expect(standalone).toContain(SHELF_TEST_STRINGS.en.chip);
    expect(standalone).toContain(NOTE_AI_STRINGS.en.tryChip);

    const promoted = renderToStaticMarkup(
      createElement(HeroStrip, {
        t: STRINGS.en,
        lang: 'en',
        showDemoButton: true,
        hidePromoted: true,
        onStartTour: () => {},
        onTryNote: () => {},
        onToggleCompare: () => {},
      })
    );
    expect(promoted).not.toContain('data-testid="ai-vs-graph-btn"');
    expect(promoted).not.toContain('data-testid="try-note-btn"');
    expect(promoted).toContain('data-testid="try-demo-btn"');
  });
});

describe('MC-EDGE item 2: Why tab Run live button and labelled sources', () => {
  it.each(['en', 'hi', 'te'] as const)('offers a Run live button with recorded metadata and swaps to live label in %s', (lang) => {
    const rec = {
      findings: [
        {
          id: 'confirmed:1',
          state: 'confirmed' as const,
          items: ['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu'],
          clashes: [SAMPLE_CLASH],
          concerns: [],
          otherGraphReason: false,
        },
      ],
      counts: { confirmed: 1, ai_only: 0, graph_only: 0 },
      nothingFound: false,
    };

    const recordedHtml = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: {
          ...EMPTY_INSIGHTS,
          forKey: 'k',
          clashes: [SAMPLE_CLASH],
          reconciliation: rec,
          recordedMeta: { model: 'gemini-3.5-flash-lite', recordedAt: '2026-12-22' },
          liveStatus: 'unavailable',
        },
        s: MAP_STRINGS[lang],
        lang,
      })
    );
    expect(recordedHtml).toContain('data-testid="why-run-live-btn"');
    expect(recordedHtml).toContain(MAP_STRINGS[lang].runLiveBtn);
    expect(recordedHtml).toContain('data-testid="why-live-status"');
    expect(recordedHtml).toContain('2026-12-22');

    const liveHtml = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: {
          ...EMPTY_INSIGHTS,
          forKey: 'k',
          clashes: [SAMPLE_CLASH],
          reconciliation: rec,
          recordedMeta: null,
          liveModel: 'gemini-3.5-flash-lite',
          liveStatus: 'live',
        },
        s: MAP_STRINGS[lang],
        lang,
      })
    );
    expect(liveHtml).not.toContain('data-testid="why-run-live-btn"');
    expect(liveHtml).toContain(MAP_STRINGS[lang].liveAndGraphAgree);
    expect(liveHtml).toContain(MAP_STRINGS[lang].liveMeta('gemini-3.5-flash-lite'));
  });

  it('names an ingredient from the path when brands are empty so DailyMed buttons are never generic', () => {
    const noBrandClash: ClashItem = {
      ...SAMPLE_CLASH,
      id: 'path-only',
      brands: [],
      source: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abc123',
    };
    const sources = buildWhySources([noBrandClash], MAP_STRINGS.en, CLASH_CARD_STRINGS.en.sourceTitles);
    expect(sources).toHaveLength(1);
    expect(sources[0]!.label).toContain('Acetaminophen');
  });
});

describe('MC-EDGE item 3: US rounded apothecary frame vs India Mughal arch', () => {
  it('draws a neutral rounded apothecary frame for US and keeps the Mughal arch for India with identical bounds', () => {
    const us = nichePath('us', 0);
    const ind = nichePath('in', 0);
    expect(us).toBe(usFramePath(0));
    expect(ind).toBe(archPath(0));
    expect(us).not.toBe(ind);
    expect(us).toMatch(/^M4 404V46Q4 24 26 24H194Q216 24 216 46V404Z$/);
    expect(ind).toContain('A106 106 0 0 1 216');

    const usHtml = renderToStaticMarkup(
      createElement(Alcove, { brand: SAMPLE_BRAND, country: 'us', lang: 'en', hot: false, tall: false, dose: 2 })
    );
    expect(usHtml).toContain('data-frame="apothecary"');
    expect(usHtml).toContain('var(--niche-us-stroke)');
    expect(usHtml).not.toContain('var(--niche-stroke-inner)');

    const usHotHtml = renderToStaticMarkup(
      createElement(Alcove, { brand: SAMPLE_BRAND, country: 'us', lang: 'en', hot: true, tall: false, dose: 2 })
    );
    expect(usHotHtml).toContain('data-frame="apothecary"');
    expect(usHotHtml).toContain('var(--niche-hot-stroke)');
    expect(usHotHtml).toContain('var(--niche-hot-top)');

    const inHtml = renderToStaticMarkup(
      createElement(Alcove, { brand: SAMPLE_BRAND, country: 'in', lang: 'en', hot: false, tall: false, dose: 2 })
    );
    expect(inHtml).toContain('data-frame="arch"');
    expect(inHtml).toContain('var(--niche-stroke)');
    expect(inHtml).toContain('var(--niche-stroke-inner)');

    const emptyUs = renderToStaticMarkup(createElement(EmptyAlcove, { lang: 'en', country: 'us', onAddClick: () => {} }));
    expect(emptyUs).toContain('data-frame="apothecary"');
    expect(emptyUs).toContain(usFramePath(0));
  });
});
