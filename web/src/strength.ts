import type { BrandSummary } from './types';

type Ingredient = BrandSummary['ingredients'][number];

/** Levothyroxine boxes print micrograms (50 mcg, not 0.05 mg). Alprazolam 0.5 mg stays in mg, as its box does. */
function strengthText(i: Ingredient): string {
  const mg = i.mg ?? 0;
  return mg < 1 && /thyroxine/i.test(i.name) ? `${Number((mg * 1000).toFixed(1))} mcg` : `${mg} mg`;
}

export function ingredientsText(ingredients: Ingredient[]): string {
  return ingredients.map((i) => (i.mg ? `${i.name} ${strengthText(i)}` : i.name)).join(' + ');
}
