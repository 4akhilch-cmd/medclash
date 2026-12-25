import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { clashAction, clashConsequence, combinationTitle } from '../src/clashCopy';
import { groupClashes } from '../src/clashGroups';
import { WarningsHero } from '../src/components/WarningsHero';
import { bootNodeDb } from '../src/db';
import { doseBar, parseDoseFact } from '../src/doseFacts';
import { buildWarningFindings } from '../src/findingsModel';
import { buildPathModel, linkEnds } from '../src/pathModel';
import type { ClashItem } from '../src/types';

const db = bootNodeDb(readFileSync(require.resolve('@relate/relate-wasm/relate_bg.wasm')), undefined, 'in');
const check = (brands: string[], foods: string[] = []) => db.checkCabinet(brands, foods).clashes;
const LANGS = ['en', 'hi', 'te'] as const;

function duplicate(detail: string): ClashItem {
  return { ...check(['dolo650', 'sinarest'])[0]!, detail };
}

describe('dose facts', () => {
  it('reads the daily total, real dose breakdown, and adult limit from the live check', () => {
    const clash = db.checkCabinet(['dolo650', 'sinarest'], [], 'Mom').clashes[0]!;
    expect(clash.detail).toContain('650 mg × 4 + 500 mg × 3');
    expect(clash.detail).not.toContain('per combined dose');
    const fact = parseDoseFact(clash);
    expect(fact).toEqual({
      kind: 'daily',
      ingredient: 'Paracetamol',
      totalMg: 4100,
      limitMg: 4000,
      overMg: 100,
      isOver: true,
      breakdown: '650 mg × 4 + 500 mg × 3',
    });
    if (fact?.kind !== 'daily') throw new Error('expected a daily fact');
    expect(doseBar(fact)).toEqual({ fillPct: 100, limitPct: 97.6 });
  });

  it('gives the adult limit but no daily total when no doses are stored', () => {
    expect(parseDoseFact(check(['dolo650', 'sinarest'])[0]!)).toEqual({
      kind: 'combined', ingredient: 'Paracetamol', totalMg: 1150, limitMg: 4000,
    });
  });

  it('marks a total within the limit as not over', () => {
    const fact = parseDoseFact(
      duplicate('2,000 mg/day of Paracetamol at the current doses — within the adult max of 4,000 mg/day (500 mg + 500 mg per combined dose).')
    );
    if (fact?.kind !== 'daily') throw new Error('expected a daily fact');
    expect(fact.isOver).toBe(false);
    expect(doseBar(fact)).toEqual({ fillPct: 50, limitPct: 100 });
  });

  it('falls back to the combined dose, and to null when no numbers are stated', () => {
    expect(parseDoseFact(duplicate('650 mg + 500 mg = 1150 mg per combined dose (adult max 4000 mg/day).'))).toEqual({
      kind: 'combined', ingredient: 'Paracetamol', totalMg: 1150, limitMg: 4000,
    });
    expect(parseDoseFact(duplicate('5 mg + 5 mg = 10 mg per combined dose.'))).toMatchObject({ limitMg: null });
    expect(parseDoseFact(duplicate('Both medicines contain Paracetamol.'))).toBeNull();
    expect(parseDoseFact(check(['ecosprin75', 'voveran50'])[0]!)).toBeNull();
  });

  it('never duplicates "in one go" or "a day" when rendering the WarningsHero dose block', () => {
    const combinedClash: ClashItem = {
      ...duplicate('60 mg + 60 mg = 120 mg per combined dose (adult max 120 mg/day).'),
      brands: ['Mucinex DM', 'Delsym'],
      path: [
        { label: 'Brand', name: 'Mucinex DM' },
        { rel: 'CONTAINS' },
        { label: 'Ingredient', name: 'Dextromethorphan' },
        { rel: 'CONTAINS_REV' },
        { label: 'Brand', name: 'Delsym' },
      ],
    };
    const findings = buildWarningFindings([combinedClash]);
    const renderPlain = (lang: (typeof LANGS)[number]) =>
      renderToStaticMarkup(
        createElement(WarningsHero, {
          findings,
          activeFinding: findings[0]!,
          activePerson: 'Custom',
          lang,
          country: 'us',
          aiLoading: false,
          onSelectFinding: () => undefined,
          onAskAi: () => undefined,
          onSeeWhy: () => undefined,
        })
      )
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');

    const enText = renderPlain('en');
    expect(enText).toContain('120 mg');
    expect(enText).toContain('in one go');
    expect(enText).not.toMatch(/in one go\s+in one go/i);
    expect(enText.match(/in one go/gi)).toHaveLength(1);

    const hiText = renderPlain('hi');
    expect(hiText).toContain('120 mg');
    expect(hiText).not.toContain('एक बार में');

    const teText = renderPlain('te');
    expect(teText).toContain('120 mg');
    expect(teText.match(/ఒకేసారి/g)).toHaveLength(1);
  });
});

describe('clash grouping', () => {
  it('puts two reasons for one pair into one group and keeps every clash', () => {
    const clashes = check(['ecosprin75', 'glycomet500', 'lasix40', 'telma40', 'voveran50']);
    const groups = groupClashes(clashes);
    expect(clashes).toHaveLength(4);
    expect(groups).toHaveLength(3);
    expect(groups[0]).toMatchObject({ severity: 'major', lead: { type: 'direct_interaction' } });
    expect(groups[0]!.others.map((c) => c.type)).toEqual(['same_class']);
  });

  it('keeps foods apart, and takes the worst severity whichever reason leads', () => {
    const [clash] = check(['dolo650'], ['alcohol']);
    const other = check(['atorva10'], ['grapefruitjuice'])[0]!;
    expect(groupClashes([clash!, other])).toHaveLength(2);
    const [sameClass] = check(['ecosprin75', 'voveran50']).filter((c) => c.type === 'same_class');
    const direct: ClashItem = { ...sameClass!, id: 'd', type: 'direct_interaction', severity: 'moderate' };
    const [group] = groupClashes([sameClass!, direct]);
    expect(group).toMatchObject({ severity: 'major', lead: { id: 'd' } });
    expect(groupClashes([])).toEqual([]);
  });
});

describe('clash copy', () => {
  const cabinet = ['dolo650', 'sinarest', 'ecosprin75', 'voveran50', 'atorva10', 'thyronorm50', 'shelcal500'];
  const groups = groupClashes(check(cabinet, ['grapefruitjuice', 'alcohol']));

  it('names the combination, including a food', () => {
    const titles = groups.map((g) => combinationTitle(g.lead));
    expect(titles).toContain('Dolo 650 + Sinarest');
    expect(titles).toContain('Atorva 10 + Grapefruit juice');
  });

  it.each(LANGS)('gives every card a consequence and a careful action in %s', (lang) => {
    for (const g of groups) {
      expect(clashConsequence(g.lead, lang).length).toBeGreaterThan(15);
      const action = clashAction(g, lang);
      expect(action.length).toBeGreaterThan(20);
      expect(action).not.toMatch(/\bsafe\b/i);
    }
  });

  it('never tells anyone to stop a prescribed medicine', () => {
    const aspirin = groups.find((g) => combinationTitle(g.lead).startsWith('Ecosprin'));
    expect(clashAction(aspirin!, 'en')).toContain("Don't stop a prescribed medicine on your own");
  });
});

describe('path model', () => {
  it('follows the arrow direction, including reversed edges', () => {
    const model = buildPathModel([
      { label: 'Brand', name: 'A' },
      { rel: 'CONTAINS' },
      { label: 'Ingredient', name: 'X' },
      { rel: 'CONTAINS_REV' },
      { label: 'Brand', name: 'B' },
    ]);
    expect(model.links.map((l) => l.rel)).toEqual(['CONTAINS', 'CONTAINS']);
    expect(linkEnds(model, 0)).toEqual({ from: 'A', to: 'X' });
    expect(linkEnds(model, 1)).toEqual({ from: 'B', to: 'X' });
  });
});
