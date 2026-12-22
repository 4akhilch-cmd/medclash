// Which ingredients the clash engine actually holds interaction data for, and tagging brands with the gaps.
//
// "Covered" means the graph has at least one edge that can connect the ingredient to a different medicine
// or food effect: a drug-drug INTERACTS_WITH edge, a liver-enzyme edge (METABOLIZED_BY, INHIBITS, INDUCES)
// or a dose-spacing SPACE_APART edge.
//
// Deliberately not counted:
// - IN_CLASS: it only compares an ingredient with others of its own class. Counting it marks every
//   ingredient but one as covered, so cetirizine + warfarin would read "no clash" with no data behind it.
// - Food-only interaction edges: they say nothing about a second medicine.
// - Shared ingredients: the duplicate check needs no data, and a duplicate is reported as a clash anyway.
import type { BrandSummary } from './types';

export const KNOWN_INGREDIENTS_CYPHER = `
  MATCH (i:Ingredient)-[:INTERACTS_WITH]-(:Ingredient) RETURN i.name AS name
  UNION
  MATCH (i:Ingredient)-[:METABOLIZED_BY|INHIBITS|INDUCES]->(:Enzyme) RETURN i.name AS name
  UNION
  MATCH (i:Ingredient)-[:SPACE_APART]-() RETURN i.name AS name
`;

/** A brand with no listed ingredients cannot be checked at all, so it reports itself as the gap. */
export function tagCoverage(brands: BrandSummary[], known: ReadonlySet<string>): BrandSummary[] {
  return brands.map((b) => ({
    ...b,
    unknownIngredients: b.ingredients.length
      ? b.ingredients.map((i) => i.name).filter((name) => !known.has(name))
      : [b.name],
  }));
}
