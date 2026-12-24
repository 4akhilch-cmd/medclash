import type { BrandSummary } from './types';

const MCG_NAMES = /thyroxine|vitamin|folic|selenium|iodine|biotin|copper/i;

type Ingredient = BrandSummary['ingredients'][number];

/** Units as printed on the pack: IU for vitamin D, mcg for thyroxine and tiny vitamin doses. Alprazolam 0.5 mg stays in mg. */
export function strengthText(i: Ingredient): string {
  const mg = i.mg ?? 0;
  if (/vitamin d/i.test(i.name)) return `${Math.round(mg * 40000).toLocaleString('en-US')} IU`;
  return mg < 1 && MCG_NAMES.test(i.name) ? `${Number((mg * 1000).toFixed(1))} mcg` : `${mg} mg`;
}

export function ingredientsText(ingredients: Ingredient[]): string {
  return ingredients.map((i) => (i.mg ? `${i.name} ${strengthText(i)}` : i.name)).join(' + ');
}
