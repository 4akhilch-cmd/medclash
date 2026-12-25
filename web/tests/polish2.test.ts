// Unit tests for MC-POLISH2: 390px shelf niche sizing, Why source labels & zero-gap pharmacist row, 8-med map focus, recorded AI metadata.
import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { EMPTY_INSIGHTS, WhySummaryColumn } from '../src/components/GraphExplorer';
import { buildWhySources } from '../src/hooks/useWhyInsights';
import { bootNodeDb } from '../src/db';
import { buildWarningFindings } from '../src/findingsModel';
import { readFocusKeys, resolveActiveFinding } from '../src/focusFinding';
import { CLASH_CARD_STRINGS } from '../src/i18n/clashCard';
import { MAP_STRINGS } from '../src/i18n/medicineMap';
import { buildElements } from '../src/mapCy';
import { focusForFinding, isCrowdedMap } from '../src/mapFocus';
import { layoutMap, sharedIngredients } from '../src/mapModel';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasm = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const warningsCss = fs.readFileSync(path.resolve(__dirname, '../src/look/warnings.css'), 'utf-8');
const usDb = bootNodeDb(wasm, undefined, 'us');
const BIG_8 = ['plavix75', 'prilosecotc20', 'lasix40', 'motrinib200', 'zocor40', 'norvasc5', 'zanaflex4', 'cipro500'];

describe('MC-POLISH2 item 1: 390px shelf sizing', () => {
  it('sizes mobile .mc-shelf.is-wide columns dynamically from scroller width instead of hardcoded 118px', () => {
    const mobileBlock = warningsCss.slice(warningsCss.indexOf('@media (max-width: 700px)'));
    expect(mobileBlock).not.toContain('118px');
    expect(mobileBlock).toContain('--scroller-w');
    expect(warningsCss).toContain('container-type: inline-size');
  });
});

describe('MC-POLISH2 item 2: Why column sources and pharmacist row', () => {
  it('labels each source button with its medicine or pair and drops duplicate button text', () => {
    const { clashes } = usDb.checkCabinet(BIG_8, []);
    const sources = buildWhySources(clashes, MAP_STRINGS.en, CLASH_CARD_STRINGS.en.sourceTitles);
    expect(sources.length).toBeGreaterThanOrEqual(2);
    const labels = sources.map((s) => s.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[0]).toContain('Plavix 75');
    expect(labels[1]).toMatch(/Cipro 500|Zanaflex 4|Motrin IB 200/);
  });

  it('hides the pharmacist row when gapCount is 0 and shows it when gapCount > 0', () => {
    const { clashes } = usDb.checkCabinet(BIG_8, []);
    const zeroHtml = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: { ...EMPTY_INSIGHTS, forKey: 'k', clashes, gapCount: 0 },
        s: MAP_STRINGS.en,
        lang: 'en',
      })
    );
    expect(zeroHtml).not.toContain(MAP_STRINGS.en.needsPharmacistTitle);

    const gapHtml = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: { ...EMPTY_INSIGHTS, forKey: 'k', clashes, gapCount: 2 },
        s: MAP_STRINGS.en,
        lang: 'en',
      })
    );
    expect(gapHtml).toContain(MAP_STRINGS.en.needsPharmacistTitle);
    expect(gapHtml).toContain('2 pairs');
  });
});

describe('MC-POLISH2 item 3: readable 8-medicine Why map focused on hero clash', () => {
  it('detects crowding, focuses the hero clash path at the top, and fades non-focused edges without label pileups', () => {
    const data = usDb.getCabinetSubgraph(BIG_8, []);
    const check = usDb.checkCabinet(BIG_8, []);
    expect(isCrowdedMap(data)).toBe(true);
    const findings = buildWarningFindings(check.clashes, check.triple, check.brain);
    const hero = findings[0]!;
    const focus = focusForFinding(data, hero, 'en');
    expect(focus).not.toBeNull();
    expect(focus!.nodeIds.has('Brand:Plavix 75')).toBe(true);
    expect(focus!.nodeIds.has('Ingredient:Clopidogrel')).toBe(true);
    expect(focus!.clashEdgeIds.size).toBeGreaterThanOrEqual(2);
    expect(focus!.clashEdgeIds.size).toBeLessThanOrEqual(6);

    const layout = layoutMap(data, 643, new Map(), focus!.nodeIds);
    const shared = new Set(sharedIngredients(data).map((x) => x.id));
    const els = buildElements(data, layout, MAP_STRINGS.en, new Map(), shared, focus);
    const edges = els.filter((e) => 'source' in e.data);
    const labeled = edges.filter((e) => Boolean(e.data.label));
    const faded = edges.filter((e) => (e.data as { opacity?: number }).opacity! < 0.3);
    expect(labeled.length).toBe(focus!.clashEdgeIds.size);
    expect(faded.length).toBeGreaterThan(15);

    const yOf = (id: string) => layout.placed.find((p) => p.id === id)!.y;
    expect(yOf('Brand:Plavix 75')).toBeLessThan(yOf('Brand:Zocor 40'));
    expect(yOf('Enzyme:CYP3A4')).toBeLessThan(yOf('Enzyme:CYP2C19'));
  });
});

describe('MC-POLISH2 item 4: recorded AI model and date on Why tab', () => {
  it.each(['en', 'hi', 'te'] as const)('renders model and recording date next to recorded AI rows in %s', (lang) => {
    const { clashes } = usDb.checkCabinet(['tylenolextrastrength500', 'nyquilseverecoldflu'], []);
    const html = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: {
          ...EMPTY_INSIGHTS,
          forKey: 'k',
          clashes,
          reconciliation: {
            findings: [
              {
                id: 'f1',
                state: 'confirmed',
                items: ['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu'],
                clashes,
                concerns: [],
                otherGraphReason: false,
              },
            ],
            counts: { confirmed: 1, ai_only: 0, graph_only: 0 },
            nothingFound: false,
          },
          recordedMeta: { model: 'gemini-3.5-flash-lite', recordedAt: '2026-12-22' },
        },
        s: MAP_STRINGS[lang],
        lang,
      })
    );
    expect(html).toContain(MAP_STRINGS[lang].aiAndGraphAgree);
    expect(html).toContain('gemini-3.5-flash-lite');
    expect(html).toContain('2026-12-22');
  });
});

describe('MC-POLISH3: Why tab opens on the hash-focused or selected clash', () => {
  it('focuses the 8-medicine graph and leads the right-column rows with focus=zocor40,norvasc5', () => {
    const data = usDb.getCabinetSubgraph(BIG_8, []);
    const check = usDb.checkCabinet(BIG_8, []);
    const findings = buildWarningFindings(check.clashes, check.triple, check.brain);
    const focusKeys = readFocusKeys('#cabinet=plavix75,zocor40,norvasc5&country=us&focus=zocor40,norvasc5');
    const active = resolveActiveFinding(findings, null, focusKeys);
    expect(active).not.toBeNull();
    expect(active!.id).toBe('norvasc5+zocor40|');

    const focus = focusForFinding(data, active, 'en');
    expect(focus).not.toBeNull();
    expect(focus!.title).toBe('Norvasc 5 × Zocor 40 direct interaction');
    expect(focus!.nodeIds.has('Brand:Zocor 40')).toBe(true);
    expect(focus!.nodeIds.has('Brand:Norvasc 5')).toBe(true);
    expect(focus!.nodeIds.has('Ingredient:Simvastatin')).toBe(true);
    expect(focus!.nodeIds.has('Ingredient:Amlodipine')).toBe(true);
    expect(focus!.nodeIds.has('Enzyme:CYP3A4')).toBe(true);
    expect(focus!.nodeIds.has('Brand:Plavix 75')).toBe(false);

    const layout = layoutMap(data, 643, new Map(), focus!.nodeIds);
    const yOf = (id: string) => layout.placed.find((p) => p.id === id)!.y;
    expect(yOf('Brand:Zocor 40')).toBeLessThan(yOf('Brand:Plavix 75'));
    expect(yOf('Brand:Norvasc 5')).toBeLessThan(yOf('Brand:Plavix 75'));
    expect(yOf('Ingredient:Simvastatin')).toBeLessThan(yOf('Ingredient:Clopidogrel'));

    const html = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: { ...EMPTY_INSIGHTS, forKey: 'k', clashes: check.clashes, gapCount: 0 },
        activeFinding: active,
        s: MAP_STRINGS.en,
        lang: 'en',
      })
    );
    const descs = [...html.matchAll(/<p class="why-op-desc">(.*?)<\/p>/g)].map((m) => m[1]);
    expect(descs).toHaveLength(3);
    expect(descs[0]).toBe('Norvasc 5 × Zocor 40 direct interaction');
    expect(descs[1]).toBe('Blocked activation: Plavix 75 (Clopidogrel)');
  });

  it('lets a manually selected warning card override hash focus= and reorders recorded AI rows on US Mom', () => {
    const momKeys = ['nyquilseverecoldflu', 'synthroid50', 'tumsregularstrength500', 'tylenolextrastrength500'];
    const { clashes } = usDb.checkCabinet(momKeys, []);
    const findings = buildWarningFindings(clashes);
    const spacingFinding = findings.find((f) => f.id === 'synthroid50+tumsregularstrength500|');
    expect(spacingFinding).toBeDefined();

    const dupClash = clashes.find((c) => c.type === 'duplicate_ingredient')!;
    const spacingClash = clashes.find((c) => c.type === 'spacing')!;
    const rec = {
      findings: [
        {
          id: 'confirmed:dup',
          state: 'confirmed' as const,
          items: ['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu'],
          clashes: [dupClash],
          concerns: [],
          otherGraphReason: false,
        },
        {
          id: 'confirmed:space',
          state: 'confirmed' as const,
          items: ['Synthroid 50', 'Tums Regular Strength 500'],
          clashes: [spacingClash],
          concerns: [],
          otherGraphReason: false,
        },
      ],
      counts: { confirmed: 2, ai_only: 0, graph_only: 0 },
      nothingFound: false,
    };

    const html = renderToStaticMarkup(
      createElement(WhySummaryColumn, {
        shared: [],
        insights: {
          ...EMPTY_INSIGHTS,
          forKey: 'k',
          clashes,
          reconciliation: rec,
          recordedMeta: { model: 'gemini-3.5-flash-lite', recordedAt: '2026-12-22' },
        },
        activeFinding: spacingFinding,
        s: MAP_STRINGS.en,
        lang: 'en',
      })
    );
    const descs = [...html.matchAll(/<p class="why-op-desc">(.*?)<\/p>/g)].map((m) => m[1]);
    expect(descs[0]).toContain('Synthroid 50');
    expect(descs[1]).toContain('Acetaminophen');
  });
});
