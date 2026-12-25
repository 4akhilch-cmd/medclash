import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { MAP_STRINGS, edgeSentence } from '../src/i18n/medicineMap';
import { buildElements, CLASH_PINK, PLAIN_SLATE, showEdgeWords } from '../src/mapCy';
import { layoutMap, mergeSubgraph, sharedIngredients, wrapText, type MapLayout } from '../src/mapModel';
import type { SubgraphData } from '../src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasm = fs.readFileSync(path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const db = bootNodeDb(wasm);

function overlaps(layout: MapLayout): string[] {
  const bad: string[] = [];
  const p = layout.placed;
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      const a = p[i];
      const b = p[j];
      const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2;
      if (!apart) bad.push(`${a.id} / ${b.id}`);
    }
  }
  return bad;
}

const CABINETS: [string, string[], string[]][] = [
  ['Dolo 650 + Sinarest + Pan 40', ['dolo650', 'sinarest', 'pan40'], []],
  ['Atorva 10 + grapefruit', ['atorva10'], ['grapefruitjuice']],
  ['Mom with food', ['dolo650', 'sinarest', 'pan40', 'atorva10'], ['grapefruitjuice', 'dairy']],
];

describe('Medicine map layout', () => {
  for (const width of [350, 390, 620, 760, 1000]) {
    for (const [name, brands, foods] of CABINETS) {
      it(`has no overlapping boxes and stays inside the canvas: ${name} at ${width}px`, () => {
        const layout = layoutMap(db.getCabinetSubgraph(brands, foods), width);
        expect(overlaps(layout)).toEqual([]);
        for (const p of layout.placed) {
          expect(p.x - p.w / 2).toBeGreaterThanOrEqual(0);
          expect(p.x + p.w / 2).toBeLessThanOrEqual(width);
          expect(p.y - p.h / 2).toBeGreaterThanOrEqual(0);
          expect(p.y + p.h / 2).toBeLessThanOrEqual(layout.height);
          expect(p.h).toBeGreaterThanOrEqual(44);
        }
      });
    }
  }

  it('stays overlap free after opening a node with many neighbours', () => {
    const base = db.getCabinetSubgraph(['dolo650', 'sinarest', 'pan40'], []);
    const { data, added } = mergeSubgraph(base, db.expandNodeNeighbours('Ingredient', 'Paracetamol'));
    expect(added).toBeGreaterThan(0);
    for (const width of [350, 760]) expect(overlaps(layoutMap(data, width))).toEqual([]);
  });

  it('uses bigger text than the old 10.5px map', () => {
    expect(layoutMap(db.getCabinetSubgraph(['dolo650'], []), 760).font).toBeGreaterThanOrEqual(15);
    expect(layoutMap(db.getCabinetSubgraph(['dolo650'], []), 350).font).toBeGreaterThanOrEqual(12);
  });

  it('wraps only at spaces and never splits a word in the middle', () => {
    const lines = wrapText('Chlorpheniramine maleate', 80, 13);
    expect(lines).toEqual(['Chlorpheniramine', 'maleate']);
  });

  it('never breaks a word in the middle on desktop or phone for India and US sample cabinets', () => {
    const usDb = bootNodeDb(wasm, undefined, 'us');
    const sets: [typeof db, string[], string[]][] = [
      ...CABINETS.map(([, b, f]): [typeof db, string[], string[]] => [db, b, f]),
      [usDb, ['tylenolextrastrength500', 'nyquilseverecoldflu', 'synthroid50', 'tumsregularstrength500'], []],
    ];
    for (const [packDb, brands, foods] of sets) {
      for (const width of [350, 360, 390, 640, 760]) {
        const data = packDb.getCabinetSubgraph(brands, foods);
        const layout = layoutMap(data, width);
        for (const p of layout.placed) {
          const name = data.nodes.find((n) => n.id === p.id)!.name;
          const shown = p.lines.join(' ');
          for (const w of name.split(/\s+/)) expect(shown).toContain(w);
        }
      }
    }
  });
  it('places medicines sharing an ingredient side by side at the top without crossing Pan 40', () => {
    const data = db.getCabinetSubgraph(['dolo650', 'pan40', 'sinarest'], []);
    const layout = layoutMap(data, 760);
    const yOf = (name: string) => {
      const node = data.nodes.find((n) => n.name === name)!;
      return layout.placed.find((p) => p.id === node.id)!.y;
    };
    expect(yOf('Dolo 650')).toBeLessThan(yOf('Sinarest'));
    expect(yOf('Sinarest')).toBeLessThan(yOf('Pan 40'));
    expect(yOf('Paracetamol')).toBeLessThan(yOf('Pantoprazole'));
  });
});

describe('Medicine map shared ingredient', () => {
  it('finds Paracetamol shared by Dolo 650 and Sinarest', () => {
    const shared = sharedIngredients(db.getCabinetSubgraph(['dolo650', 'sinarest', 'pan40'], []));
    expect(shared).toHaveLength(1);
    expect(shared[0].ingredient).toBe('Paracetamol');
    expect(shared[0].medicines.sort()).toEqual(['Dolo 650', 'Sinarest']);
  });

  it('finds nothing shared when no ingredient repeats', () => {
    expect(sharedIngredients(db.getCabinetSubgraph(['dolo650', 'pan40'], []))).toEqual([]);
  });

  it('marks the shared ingredient and its lines for emphasis', () => {
    const data = db.getCabinetSubgraph(['dolo650', 'sinarest'], []);
    const layout = layoutMap(data, 760);
    const ids = new Set(sharedIngredients(data).map((x) => x.id));
    const els = buildElements(data, layout, MAP_STRINGS.en, new Map(), ids);
    expect(els.filter((e) => e.classes === 'shared').map((e) => e.data.id)).toEqual([...ids]);
    const thick = els.filter((e) => 'source' in e.data && e.data.width === 5);
    expect(thick).toHaveLength(2);
  });

  it('paints non-clash Chlorpheniramine->CYP2D6 in muted slate and real enzyme clashes in pink', () => {
    const momData = db.getCabinetSubgraph(['dolo650', 'sinarest', 'pan40'], []);
    const momLayout = layoutMap(momData, 760);
    const momShared = new Set(sharedIngredients(momData).map((x) => x.id));
    const momEls = buildElements(momData, momLayout, MAP_STRINGS.en, new Map(), momShared);
    const nonClash = momEls.find((e) => 'source' in e.data && e.data.source === 'Ingredient:Chlorpheniramine' && e.data.target === 'Enzyme:CYP2D6');
    expect(nonClash && 'color' in nonClash.data ? nonClash.data.color : null).toBe(PLAIN_SLATE);

    const dadData = db.getCabinetSubgraph(['atorva10'], ['grapefruitjuice']);
    const dadLayout = layoutMap(dadData, 760);
    const dadEls = buildElements(dadData, dadLayout, MAP_STRINGS.en, new Map(), new Set());
    const enzymeClash = dadEls.find((e) => 'source' in e.data && e.data.source === 'Food:Grapefruit juice' && e.data.target === 'Enzyme:CYP3A4');
    expect(enzymeClash && 'color' in enzymeClash.data ? enzymeClash.data.color : null).toBe(CLASH_PINK);
  });
});

describe('Medicine map words', () => {
  it('uses plain edge labels in all three languages, never the raw names', () => {
    const raw = ['CONTAINS', 'IN_CLASS', 'METABOLIZED_BY'];
    for (const lang of ['en', 'hi', 'te'] as const) {
      for (const rel of raw) {
        const label = MAP_STRINGS[lang].relLabel[rel];
        expect(label).toBeTruthy();
        expect(label).not.toMatch(/[A-Z_]{4,}/);
      }
    }
    expect(MAP_STRINGS.en.relLabel.CONTAINS).toBe('contains');
    expect(MAP_STRINGS.en.relLabel.IN_CLASS).toBe('is a type of');
    expect(MAP_STRINGS.en.relLabel.METABOLIZED_BY).toBe('processed by');
  });

  it('writes every edge of a real cabinet as a sentence in each language', () => {
    const data = db.getCabinetSubgraph(['atorva10'], ['grapefruitjuice']);
    const names = new Map(data.nodes.map((n) => [n.id, n.name]));
    for (const lang of ['en', 'hi', 'te'] as const) {
      for (const e of data.edges) {
        const text = edgeSentence(MAP_STRINGS[lang], e.rel, names.get(e.source)!, names.get(e.target)!);
        expect(text).toContain(names.get(e.source)!);
        expect(text).not.toMatch(/IN_CLASS|METABOLIZED_BY|CONTAINS/);
      }
    }
  });

  it('keeps the plain title free of developer words in every language', () => {
    for (const lang of ['en', 'hi', 'te'] as const) {
      expect(MAP_STRINGS[lang].title).not.toMatch(/Subgraph|Explorer|Cypher|Relate/i);
    }
  });

  it('draws no words on the lines of a phone-width map, and a short sentence list replaces them', () => {
    const data: SubgraphData = db.getCabinetSubgraph(['dolo650', 'sinarest'], []);
    expect(showEdgeWords(layoutMap(data, 350), data.edges.length, true)).toBe(false);
    expect(showEdgeWords(layoutMap(data, 760), data.edges.length, false)).toBe(true);
  });
});
