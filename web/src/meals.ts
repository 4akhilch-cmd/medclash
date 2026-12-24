// Meals people name ("palak paneer") resolved to the foods that define them, using (:Meal)-[:HAS]->(:Food) from the graph.
import type { Lang } from './i18n';
import type { ClashItem, FoodItem, MealItem } from './types';

const fold = (text: string) => text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** Every typed word must start a word of the meal's name (any language) or its search words. */
export function findMeals(meals: readonly MealItem[], query: string, limit = 4): MealItem[] {
  const typed = fold(query);
  if (typed.length < 3) return [];
  const words = typed.split(' ');
  const hits = meals.filter((m) => {
    const own = fold([m.names.en, m.names.hi, m.names.te, m.searchWords].join(' ')).split(' ');
    return words.every((w) => own.some((o) => o.startsWith(w)));
  });
  const byName = (m: MealItem) => (fold(m.names.en).startsWith(typed) ? 0 : 1);
  return hits.sort((a, b) => byName(a) - byName(b)).slice(0, limit);
}

/** Foods ticked directly plus the foods inside the chosen meals, each once. */
export function allFoodKeys(direct: readonly string[], meals: readonly MealItem[]): string[] {
  return [...new Set([...direct, ...meals.flatMap((m) => m.foodKeys)])];
}

function clashFoodKey(clash: ClashItem, foods: readonly FoodItem[]): string | null {
  const last = clash.path[clash.path.length - 1];
  const name = last && 'label' in last && last.label === 'Food' ? last.name : null;
  return foods.find((f) => f.name === name)?.key ?? null;
}

/** Names the chosen meals behind each food warning and adds them to its path: one warning, however many meals. */
export function nameMealsInClashes(
  clashes: ClashItem[],
  meals: readonly MealItem[],
  foods: readonly FoodItem[]
): ClashItem[] {
  if (meals.length === 0) return clashes;
  return clashes.map((clash) => {
    const food = clashFoodKey(clash, foods);
    const from = food ? meals.filter((m) => m.foodKeys.includes(food)) : [];
    if (from.length === 0) return clash;
    return {
      ...clash,
      meals: from,
      path: [...clash.path, { rel: 'HAS', dir: 'in' as const }, { label: 'Meal', name: from.map((m) => m.names.en).join(' + ') }],
    };
  });
}

export function mealNames(meals: readonly MealItem[], lang: Lang): string {
  return meals.map((m) => m.names[lang]).join(', ');
}

/** Chosen meals that raised no food warning. The screen must say so without calling them safe. */
export function mealsWithoutWarning(meals: readonly MealItem[], clashes: readonly ClashItem[]): MealItem[] {
  const warned = new Set(clashes.flatMap((c) => c.meals?.map((m) => m.key) ?? []));
  return meals.filter((m) => !warned.has(m.key));
}
