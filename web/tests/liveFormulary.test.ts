// Unit tests for MC-FORM: live openFDA lookup, graph ingredient mapping, AI fallback, failure mode, and source labels.
import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SecondOpinionResult } from '../src/components/SecondOpinionResult';
import { ShelfWall } from '../src/components/ShelfWall';
import { bootNodeDb } from '../src/db';
import { STRINGS } from '../src/i18n';
import { FORMULARY_STRINGS } from '../src/i18n/formulary';
import { SECOND_OPINION_STRINGS } from '../src/i18n/secondOpinion';
import { clearLabelLookupCache, lookupLabel, stripTrailingStrength } from '../src/labelLookup';
import {
  brandAnswerSource,
  liveBrandsNeedingAi,
  lookupLiveMedicine,
  mapLabelToGraph,
  shelfAnswerSource,
} from '../src/liveFormulary';
import { formatBrandsForAi } from '../src/secondOpinionNames';
import type { BrandSummary } from '../src/types';

const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));
const usDb = bootNodeDb(wasm, undefined, 'us');
const reply = (status: number, body: unknown = {}) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

const ENTRESTO_FDA = {
  set_id: 'entresto-set-id',
  openfda: { brand_name: ['ENTRESTO'], generic_name: ['SACUBITRIL AND VALSARTAN'], substance_name: ['SACUBITRIL', 'VALSARTAN'] },
};
const HUMIRA_FDA = {
  set_id: 'humira-set-id',
  openfda: { brand_name: ['HUMIRA'], generic_name: ['ADALIMUMAB'], substance_name: ['ADALIMUMAB'] },
};

beforeEach(() => clearLabelLookupCache());

describe('openFDA live lookup with trailing strengths and failure handling', () => {
  it('strips trailing strengths like 97/103 or 1 mg before querying openFDA', async () => {
    expect(stripTrailingStrength('Entresto 97/103')).toBe('Entresto');
    expect(stripTrailingStrength('Ozempic 1 mg')).toBe('Ozempic');
    expect(stripTrailingStrength('Store "Pain" Relief')).toBe('Store "Pain" Relief');

    const fetcher = reply(200, { results: [ENTRESTO_FDA] });
    const res = await lookupLabel('Entresto 97/103', fetcher);
    expect(res.state).toBe('found');
    if (res.state !== 'found') return;
    expect(res.label.ingredients).toEqual(['sacubitril', 'valsartan']);
    const url = new URL(String(fetcher.mock.calls[0]![0]));
    expect(url.searchParams.get('search')).toContain('"Entresto"');
  });

  it('handles openFDA 404, 503, and network errors cleanly without throwing', async () => {
    const preview = async (n: string, l: { name: string; ingredients: string[]; url: string }) => usDb.previewLiveFdaLabel(n, l);

    const notFound = await lookupLiveMedicine('Zzyxalflorp 99', preview, { fetcher: reply(404) });
    expect(notFound).toEqual({ state: 'none' });

    const serverDown = await lookupLiveMedicine('Entresto 97/103', preview, { fetcher: reply(503) });
    expect(serverDown).toEqual({ state: 'failed' });

    const offline = await lookupLiveMedicine('Entresto 97/103', preview, {
      fetcher: vi.fn(() => Promise.reject(new Error('offline'))) as typeof fetch,
    });
    expect(offline).toEqual({ state: 'failed' });
  });
});

describe('Mapping live openFDA ingredients onto the graph (Entresto -> valsartan)', () => {
  it('produces the same ARB + ACEi clash for Entresto 97/103 + Lisinopril 10, plus duplicate, class, and food rules', () => {
    const label = {
      name: 'ENTRESTO',
      ingredients: ['sacubitril', 'valsartan'],
      url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=entresto-set-id',
    };

    const entresto = usDb.addLiveFdaBrand('Entresto 97/103', label);
    expect(entresto.name).toBe('Entresto 97/103');
    expect(entresto.answerSource).toBe('fda');
    expect(entresto.liveUnmapped).toEqual(['Sacubitril']);
    expect(entresto.unknownIngredients).toContain('Sacubitril');
    expect(entresto.ingredients.map((i) => i.name)).toEqual(expect.arrayContaining(['Valsartan', 'Sacubitril']));

    const clashCheck = usDb.checkCabinet([entresto.key, 'lisinopril10'], []);
    expect(clashCheck.clashes.some((c) => c.type === 'direct_interaction' && c.severity === 'major')).toBe(true);

    const dupCheck = usDb.checkCabinet([entresto.key, 'diovan160'], []);
    expect(dupCheck.clashes.some((c) => c.type === 'duplicate_ingredient')).toBe(true);

    const foodCheck = usDb.checkCabinet([entresto.key], ['potassiumsalt']);
    expect(foodCheck.clashes.some((c) => c.type === 'food_interaction')).toBe(true);

    expect(formatBrandsForAi([entresto])[0]).toBe('Entresto (valsartan, sacubitril)');
  });

  it('adds unknown-ingredient FDA drugs cleanly for AI fallback without breaking graph checks', async () => {
    const preview = async (n: string, l: { name: string; ingredients: string[]; url: string }) => usDb.previewLiveFdaLabel(n, l);
    const live = await lookupLiveMedicine('Humira', preview, { fetcher: reply(200, { results: [HUMIRA_FDA] }) });
    expect(live.state).toBe('found');
    if (live.state !== 'found') return;

    const humira = usDb.addLiveFdaBrand('Humira', live.label);
    expect(humira.answerSource).toBe('ai');
    expect(brandAnswerSource(humira)).toBe('ai');
    expect(humira.unknownIngredients).toEqual(['Adalimumab']);
    expect(liveBrandsNeedingAi([humira])).toHaveLength(1);
    expect(formatBrandsForAi([humira])).toEqual(['Humira (adalimumab)']);

    const check = usDb.checkCabinet([humira.key, 'lisinopril10'], []);
    expect(check.clashes).toEqual([]);
    expect(usDb.buildDailyTimetable('Custom', [humira.key, 'lisinopril10']).empty).toBe(false);
    expect(usDb.getCabinetSubgraph([humira.key, 'lisinopril10'], []).nodes.length).toBeGreaterThan(0);
  });
});

describe('Judge medicines, source labels, and EN/HI/TE localization', () => {
  it('matches Ozempic 1 mg, Eliquis 5 + aspirin 81, Jardiance 10 + Lasix 40 in US graph', () => {
    const ozempicHits = usDb.findCloseBrands('Ozempic 1 mg', 8);
    expect(ozempicHits.some((b) => b.key === 'ozempic1')).toBe(true);
    const ozempic1 = ozempicHits.find((b) => b.key === 'ozempic1')!;
    expect(formatBrandsForAi([ozempic1])).toEqual(['Ozempic (semaglutide)']);

    const eliquisAspirin = usDb.checkCabinet(['eliquis5', 'bayerlowdoseaspirin81'], []);
    expect(eliquisAspirin.clashes.some((c) => c.severity === 'major')).toBe(true);

    const jardianceLasix = usDb.checkCabinet(['jardiance10', 'lasix40'], []);
    expect(jardianceLasix.clashes.some((c) => c.type === 'direct_interaction')).toBe(true);

    expect(usDb.findCloseBrands('Zzyxalflorp 99', 8)).toEqual([]);
  });

  it('shows exact shelf source phrases and marks AI fallback findings clearly', () => {
    const graphBrand: BrandSummary = {
      key: 'lisinopril10', name: 'Lisinopril 10', manufacturer: '', form: 'Tablet', source: 'DailyMed',
      ingredients: [{ name: 'Lisinopril', mg: 10 }],
    };
    const fdaBrand: BrandSummary = {
      key: 'fda_entresto97103', name: 'Entresto 97/103', manufacturer: '', form: 'Tablet',
      source: 'openFDA live label (https://dailymed.nlm.nih.gov)', answerSource: 'fda',
      ingredients: [{ name: 'Valsartan', mg: null }, { name: 'Sacubitril', mg: null }],
      liveUnmapped: ['Sacubitril'],
    };
    const aiBrand: BrandSummary = {
      key: 'fda_humira', name: 'Humira', manufacturer: '', form: 'Tablet',
      source: 'openFDA live label (https://dailymed.nlm.nih.gov)', answerSource: 'ai',
      ingredients: [{ name: 'Adalimumab', mg: null }],
      liveUnmapped: ['Adalimumab'],
    };

    expect(shelfAnswerSource([graphBrand])).toBe('graph');
    expect(shelfAnswerSource([graphBrand, fdaBrand])).toBe('fda');
    expect(shelfAnswerSource([graphBrand, aiBrand])).toBe('ai');

    const renderShelf = (brands: BrandSummary[]) =>
      renderToStaticMarkup(
        createElement(ShelfWall, {
          t: STRINGS.en, lang: 'en', country: 'us', people: [], activePerson: 'Custom', brands,
          dosesByKey: {}, swaps: [], highlightKeys: [], linkTag: '', linkId: 'none',
          onSelectPerson: () => {}, onChangeDose: () => {}, onRemoveBrand: () => {},
          onApplySwap: () => {}, onFocusSearch: () => {},
        })
      );

    expect(renderShelf([graphBrand])).toContain('From our graph');
    expect(renderShelf([graphBrand, fdaBrand])).toContain('From the FDA label');
    expect(renderShelf([graphBrand, aiBrand])).toContain('From the AI');

    const aiHtml = renderToStaticMarkup(
      createElement(SecondOpinionResult, {
        outcome: {
          kind: 'live',
          lang: 'en',
          opinion: {
            model: 'gemini-test',
            concerns: [{ type: 'drug_interaction', items: ['Humira', 'Lisinopril 10'], reason: 'Mock AI note.', severity: 'moderate' }],
            unrecognised: [],
          },
        },
        items: [{ key: 'b:fda_humira', name: 'Humira' }, { key: 'b:lisinopril10', name: 'Lisinopril 10' }],
        clashes: [],
        s: SECOND_OPINION_STRINGS.en,
        lang: 'en',
        liveAiNames: ['Humira'],
        onShowClash: () => {},
      })
    );
    expect(aiHtml).toContain('data-testid="so-source-label-ai"');
    expect(aiHtml).toContain('From the FDA label and AI — not in our graph');
  });

  it('has complete EN, HI, and TE formulary strings that never call anything safe', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      const f = FORMULARY_STRINGS[lang];
      const all = [
        f.sourcePhrase.graph, f.sourcePhrase.fda, f.sourcePhrase.ai,
        f.addLiveBtn('Entresto'), f.mappedLine('Valsartan'), f.unmappedLine('Sacubitril'),
        f.aiFallbackOnlyLine, f.liveFailedKeepLocal, f.aiFallbackBanner('Humira', 'Adalimumab'),
        f.aiFallbackChip, f.aiCheckingUnmapped('Humira'), f.aiUnavailableUnmapped('Humira'),
        f.aiNeedSecondItem('Humira', 'Adalimumab'), f.pasteLookupBtn, f.pasteLookupNone,
        f.pasteLookupFailed, f.infoOnlyFooter,
      ].join(' ');
      expect(all.length).toBeGreaterThan(100);
      expect(all.toLowerCase()).not.toMatch(/\bsafe\b/);
    }
    expect(FORMULARY_STRINGS.en.aiFallbackBanner('X', 'Y').toLowerCase()).toContain('information only, not medical advice');
  });

  it('maps synonym acetaminophen from openFDA onto graph paracetamol node', () => {
    const plan = mapLabelToGraph(
      'Store Relief 500 mg',
      { name: 'Store Relief', ingredients: ['ACETAMINOPHEN'], url: 'https://example.com' },
      new Map([['paracetamol', 'Paracetamol']]),
      'us'
    );
    expect(plan.matchedIngredients).toEqual([{ key: 'paracetamol', name: 'Paracetamol', mg: 500 }]);
    expect(plan.unmatchedIngredients).toEqual([]);
    expect(plan.answerSource).toBe('fda');
  });
});
