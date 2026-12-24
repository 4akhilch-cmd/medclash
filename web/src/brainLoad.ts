// Three or more medicines that act on the brain in one cabinet. queries/brain_load.cypher decides.

export interface BrainMember {
  brand: string;
  brandKey: string;
  ingredient: string;
}

export interface BrainLoad {
  members: BrainMember[];
}

export const BRAIN_SOURCE = {
  name: 'American Geriatrics Society, 2023 Beers Criteria, Table 5',
  url: 'https://doi.org/10.1111/jgs.18372',
} as const;

const LEAST = 3;

/** Turns the brain_load rows into a warning, or null below three different ingredients. */
export function buildBrainLoad(rows: readonly Record<string, unknown>[]): BrainLoad | null {
  const members = new Map<string, BrainMember>();
  for (const row of rows) {
    const member = { brand: String(row.brand), brandKey: String(row.brand_key), ingredient: String(row.ingredient) };
    members.set(`${member.brandKey}|${member.ingredient}`, member);
  }
  const list = [...members.values()];
  return new Set(list.map((m) => m.ingredient)).size >= LEAST ? { members: list } : null;
}

export function brainBrands(load: BrainLoad): string[] {
  return [...new Set(load.members.map((m) => m.brand))];
}
