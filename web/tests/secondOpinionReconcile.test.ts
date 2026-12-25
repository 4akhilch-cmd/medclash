import { describe, expect, it } from 'vitest';
import type { AiConcern, ConcernType } from '../api/_lib/schema';
import { resolveItem, type CabinetItem } from '../src/secondOpinionNames';
import { reconcile } from '../src/secondOpinionReconcile';
import type { ClashItem, ClashType, PathStep } from '../src/types';

const items: CabinetItem[] = [
  { key: 'b:dolo650', name: 'Dolo 650' },
  { key: 'b:sinarest', name: 'Sinarest' },
  { key: 'b:telma40', name: 'Telma 40' },
  { key: 'b:clopilet75', name: 'Clopilet 75' },
  { key: 'b:omez20', name: 'Omez 20' },
  { key: 'f:grapefruitjuice', name: 'Grapefruit juice' },
  { key: 'f:caffeine', name: 'Chai / coffee (caffeine)' },
];
const nameOf = (key: string) => items.find((i) => i.key === `b:${key}`)?.name ?? key;

function clash(type: ClashType, brandKeys: string[], extra: Partial<ClashItem> = {}): ClashItem {
  return {
    id: `${type}:${brandKeys.join('+')}`, clashKey: '', type, severity: 'major', title: '', summary: '', detail: '',
    brands: brandKeys.map(nameOf), brandKeys, source: '', path: [], cypher: '', querySource: '', params: {}, ...extra,
  };
}
function concern(type: ConcernType, names: string[]): AiConcern {
  return { type, items: names, reason: `${type} reason`, severity: 'major' };
}
const states = (c: AiConcern[], g: ClashItem[]) => reconcile(c, g, items).findings.map((f) => f.state);
const foodPath = (food: string, rel = 'INHIBITS'): PathStep[] => [{ rel, dir: 'in' }, { label: 'Food', name: food }];

describe('resolveItem', () => {
  it.each([
    ['dolo-650', 'b:dolo650'],
    ['Dolo', 'b:dolo650'],
    ['DOLO 650 Tablet', 'b:dolo650'],
    ['Synarest', 'b:sinarest'],
    ['डोलो 650', 'b:dolo650'],
    ['grapefruit', 'f:grapefruitjuice'],
    ['Coffee', 'f:caffeine'],
    ['Clopillet 75mg', 'b:clopilet75'],
    ['Dolo 500', null],
    ['Warfarin', null],
    ['om', null],
    ['', null],
  ])('%s -> %s', (name, key) => {
    expect(resolveItem(name, items)).toBe(key);
  });

  it('refuses an ambiguous name', () => {
    const two = [{ key: 'b:1', name: 'Telma 40' }, { key: 'b:2', name: 'Telma 80' }];
    expect(resolveItem('Telma', two)).toBeNull();
    expect(resolveItem('Telma 80', two)).toBe('b:2');
  });
});

describe('reconcile', () => {
  const duplicate = clash('duplicate_ingredient', ['dolo650', 'sinarest']);

  it('confirms the same items and the same kind of problem, despite spelling', () => {
    const r = reconcile([concern('duplicate_ingredient', ['Synarest', 'dolo-650'])], [duplicate], items);
    expect(r.counts).toEqual({ confirmed: 1, ai_only: 0, graph_only: 0 });
    expect(r.findings[0]).toMatchObject({ items: ['Dolo 650', 'Sinarest'], clashes: [duplicate], otherGraphReason: false });
  });

  it('does not confirm a different kind of problem on the same pair', () => {
    const r = reconcile([concern('drug_interaction', ['Dolo 650', 'Sinarest'])], [duplicate], items);
    expect(r.findings.map((f) => f.state)).toEqual(['ai_only', 'graph_only']);
    expect(r.findings[0]?.otherGraphReason).toBe(true);
  });

  it('separates AI-only and graph-only findings on different pairs', () => {
    const r = reconcile([concern('drug_interaction', ['Telma 40', 'Dolo 650'])], [duplicate], items);
    expect(r.counts).toEqual({ confirmed: 0, ai_only: 1, graph_only: 1 });
    expect(r.findings[0]?.otherGraphReason).toBe(false);
  });

  it('reports when neither found anything', () => {
    expect(reconcile([], [], items)).toMatchObject({ nothingFound: true, findings: [] });
    expect(reconcile([], [duplicate], items).nothingFound).toBe(false);
  });

  it('keeps a concern about something outside the cabinet as unverified', () => {
    const r = reconcile([concern('drug_interaction', ['Warfarin', 'Dolo 650'])], [], items);
    expect(r.findings[0]).toMatchObject({ state: 'ai_only', items: ['Warfarin', 'Dolo 650'] });
  });

  it('matches a food named only in the graph path', () => {
    const g = clash('enzyme_clash', ['telma40'], { path: foodPath('Grapefruit juice') });
    expect(states([concern('food_interaction', ['Telma 40', 'Grapefruit'])], [g])).toEqual(['confirmed']);
    expect(states([concern('food_interaction', ['Telma 40', 'Coffee'])], [g])).toEqual(['ai_only', 'graph_only']);
  });

  it('never confirms from one shared item, a broad list, or type "other"', () => {
    expect(states([concern('duplicate_ingredient', ['Dolo 650'])], [duplicate])).toEqual(['ai_only', 'graph_only']);
    const broad = ['Dolo 650', 'Sinarest', 'Telma 40', 'Omez 20'];
    expect(states([concern('duplicate_ingredient', broad)], [duplicate])).toEqual(['ai_only', 'graph_only']);
    expect(states([concern('other', ['Dolo 650', 'Sinarest'])], [duplicate])).toEqual(['ai_only', 'graph_only']);
  });

  it('lets a three-item concern confirm each pair it covers', () => {
    const second = clash('duplicate_ingredient', ['sinarest', 'telma40']);
    const three = concern('duplicate_ingredient', ['Dolo 650', 'Sinarest', 'Telma 40']);
    expect(states([three], [duplicate, second])).toEqual(['confirmed', 'confirmed']);
  });

  it('groups two proofs for one pair and keeps an unmentioned one separate', () => {
    const pair = ['clopilet75', 'omez20'];
    const graph = [clash('direct_interaction', pair), clash('enzyme_clash', pair), clash('same_class', pair)];
    const r = reconcile([concern('drug_interaction', ['Clopilet 75', 'Omez 20'])], graph, items);
    expect(r.findings.map((f) => [f.state, f.clashes.length, f.concerns.length])).toEqual([
      ['confirmed', 2, 1],
      ['graph_only', 1, 0],
    ]);
  });

  it('accepts timing advice for spacing rules and for clashes that carry spacing hours', () => {
    const timing = [concern('timing', ['Clopilet 75', 'Omez 20'])];
    const pair = ['clopilet75', 'omez20'];
    expect(states(timing, [clash('spacing', pair)])).toEqual(['confirmed']);
    expect(states(timing, [clash('direct_interaction', pair, { spacingHours: 4 })])).toEqual(['confirmed']);
    expect(states(timing, [clash('direct_interaction', pair)])).toEqual(['ai_only', 'graph_only']);
  });

  it('takes the blockers of a blocked route from its inhibiting enzyme clashes', () => {
    const route = clash('blocked_escape', ['telma40']);
    const enzyme = (rel: string) => clash('enzyme_clash', ['telma40'], { path: foodPath('Grapefruit juice', rel) });
    const ai = [concern('food_interaction', ['Telma 40', 'Grapefruit juice'])];
    expect(reconcile(ai, [route, enzyme('INHIBITS')], items).findings[0]?.clashes).toHaveLength(2);
    expect(states(ai, [route, enzyme('INDUCES')])).toEqual(['confirmed', 'graph_only']);
    expect(states(ai, [route])).toEqual(['ai_only', 'graph_only']);
  });
});

describe('a pair the AI named for another reason is not called unmentioned', () => {
  it('says so instead of "the AI did not mention it"', () => {
    const items = [
      { key: 'a', name: 'Zocor 40', kind: 'brand' as const },
      { key: 'b', name: 'Norvasc 5', kind: 'brand' as const },
    ];
    const clash = {
      id: 'c1',
      type: 'enzyme_clash',
      severity: 'major',
      title: 'Zocor 40 and Norvasc 5',
      summary: '',
      detail: '',
      source: '',
      evidenceLevel: '',
      brands: ['Zocor 40', 'Norvasc 5'],
      brandKeys: ['a', 'b'],
      path: [
        { label: 'Brand', name: 'Zocor 40' },
        { label: 'Brand', name: 'Norvasc 5' },
      ],
    } as unknown as Parameters<typeof reconcile>[1][number];
    const out = reconcile(
      [{ type: 'same_class', severity: 'moderate', items: ['Zocor 40', 'Norvasc 5'], reason: 'Both act on the heart.' }],
      [clash],
      items
    );
    const graphOnly = out.findings.find((f) => f.state === 'graph_only');
    expect(graphOnly?.aiNamedForAnotherReason).toBe(true);
  });
});
