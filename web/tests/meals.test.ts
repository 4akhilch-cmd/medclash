import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb, type MedClashDb } from '../src/db';
import { MEAL_STRINGS } from '../src/i18n/meals';
import { allFoodKeys, findMeals, mealsWithoutWarning, nameMealsInClashes } from '../src/meals';
import type { MealItem } from '../src/types';

const here = path.dirname(fileURLToPath(import.meta.url));
const wasm = fs.readFileSync(path.resolve(here, '../node_modules/@relate/relate-wasm/relate_bg.wasm'));
const india = bootNodeDb(wasm, undefined, 'in');
const us = bootNodeDb(wasm, undefined, 'us');

const pick = (db: MedClashDb, ...keys: string[]): MealItem[] => db.listMeals().filter((m) => keys.includes(m.key));
const check = (db: MedClashDb, brand: string, meals: MealItem[]) =>
  nameMealsInClashes(db.checkCabinet([brand], allFoodKeys([], meals)).clashes, meals, db.listFoods());

describe('meals', () => {
  it('US food names and advice use words a US reader knows', () => {
    const foods = us.listFoods();
    const texts = foods.map((f) => f.name).join(' ') + JSON.stringify(us.checkCabinet(['jantoven5', 'synthroid50'], foods.map((f) => f.key)));
    expect(texts).toContain('Leafy greens (spinach / kale)');
    expect(texts).not.toMatch(/\b(palak|methi|curd|paneer|chai)\b/i);
  });

  it('finds a meal by any of its names, in three languages', () => {
    const meals = india.listMeals();
    for (const q of ['palak pan', 'पालक पनीर', 'పాలక్']) {
      expect(findMeals(meals, q).map((m) => m.key)).toContain('palakpaneer');
    }
    expect(findMeals(meals, 'dolo')).toEqual([]);
  });

  it('Palak paneer and Warf 5: one major warning whose path ends in the meal', () => {
    const clashes = check(india, 'warf5', pick(india, 'palakpaneer'));
    const major = clashes.filter((c) => c.severity === 'major' && c.type === 'food_interaction');
    expect(major).toHaveLength(1);
    expect(major[0]!.path.at(-1)).toEqual({ label: 'Meal', name: 'Palak paneer' });
  });

  it('two spinach dishes still give one warning, naming both', () => {
    const clashes = check(india, 'warf5', pick(india, 'palakpaneer', 'dalpalak'));
    const named = clashes.filter((c) => c.meals);
    expect(named).toHaveLength(1);
    expect(named[0]!.meals).toHaveLength(2);
  });

  it('lassi with an antibiotic that milk blocks is caught', () => {
    expect(check(india, 'ciplox500', pick(india, 'lassi')).some((c) => c.meals)).toBe(true);
  });

  it('oats and tofu are caught with a thyroid tablet', () => {
    const meals = pick(us, 'oatmeal', 'tofustirfry');
    expect(check(us, 'synthroid50', meals).filter((c) => c.meals)).toHaveLength(2);
  });

  it('a meal without data is reported as "not proof", never as safe', () => {
    const honey = pick(india, 'honey');
    const quiet = mealsWithoutWarning(honey, check(india, 'warf5', honey));
    expect(quiet).toEqual(honey);
    expect(MEAL_STRINGS.en.noWarning('Honey')).toContain('not proof');
  });

  it('the map joins the meal to the medicine through the food', () => {
    const rels = india.getCabinetSubgraph(['warf5'], ['leafygreens', 'dairy'], ['palakpaneer']).edges.map((e) => e.rel);
    expect(rels).toEqual(expect.arrayContaining(['CONTAINS', 'INTERACTS_WITH', 'HAS']));
  });
});
