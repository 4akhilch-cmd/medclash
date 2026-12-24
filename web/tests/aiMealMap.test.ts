// A dish AI read is drawn on the map next to the graph's own meals, but only for foods the graph already shows.
import { describe, expect, it } from 'vitest';
import { withAiMeals } from '../src/components/GraphExplorer';
import { dailyTotalWords, doseWords } from '../src/doctorSheet';
import type { ClashItem, MealItem } from '../src/types';

const pesto: MealItem = {
  key: 'ai:pesto pasta',
  names: { en: 'Pesto pasta (AI)', hi: 'Pesto pasta (AI)', te: 'Pesto pasta (AI)' },
  searchWords: '',
  foodKeys: ['leafygreens', 'dairy'],
};
const foods = [
  { key: 'leafygreens', name: 'Leafy greens' },
  { key: 'dairy', name: 'Dairy' },
];
const greens = { id: 'Food:Leafy greens', label: 'Food', name: 'Leafy greens', props: {} };

describe('AI-read dish on the map', () => {
  it('links the dish only to foods already drawn', () => {
    const map = withAiMeals({ nodes: [greens], edges: [] }, [pesto], foods);
    expect(map.nodes.map((n) => n.name)).toEqual(['Leafy greens', 'Pesto pasta (AI)']);
    expect(map.edges).toHaveLength(1);
    expect(map.edges[0]).toMatchObject({ rel: 'HAS', target: 'Food:Leafy greens' });
  });

  it('draws nothing when none of its foods clash', () => {
    expect(withAiMeals({ nodes: [], edges: [] }, [pesto], foods).nodes).toHaveLength(0);
  });
});

describe('doctor sheet doses', () => {
  it('shows the dose, or says nobody entered one', () => {
    expect(doseWords(6, 'en')).toBe('6 a day');
    expect(doseWords(null, 'en')).toBe('dose not entered');
  });

  it('adds no daily total to a clash that has none', () => {
    const clash = { type: 'food_interaction', detail: '', path: [] } as unknown as ClashItem;
    expect(dailyTotalWords(clash, 'en')).toBe('');
  });
});
