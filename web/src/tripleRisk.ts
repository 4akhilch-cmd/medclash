// Three-medicine kidney risk: painkiller (NSAID) + ACE inhibitor or ARB + diuretic. queries/triple_risk.cypher decides.

export type TripleRole = 'painkiller' | 'pressure' | 'diuretic';

export interface TripleMember {
  role: TripleRole;
  brand: string;
  brandKey: string;
  ingredient: string;
}

export interface TripleRisk {
  members: TripleMember[];
}

/** FDA-approved labels that name this mix as a kidney risk (Micardis section 7; diclofenac renal toxicity warning). */
export const TRIPLE_SOURCES: readonly { name: string; url: string }[] = [
  {
    name: 'FDA label: telmisartan (Micardis), Drug Interactions',
    url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=3bb7bc69-7752-4c16-9c60-e61eb5355a4d',
  },
  {
    name: 'FDA label: diclofenac, Renal Toxicity',
    url: 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5d37fc5a-7a2f-432e-b4e9-e00c246ce33c',
  },
];

const ROLES: readonly TripleRole[] = ['painkiller', 'pressure', 'diuretic'];

/** Turns the triple_risk rows into a warning, or null when a role is missing. */
export function buildTripleRisk(rows: readonly Record<string, unknown>[]): TripleRisk | null {
  const byRole = ROLES.map((role) =>
    rows
      .filter((row) => row.role === role)
      .map((row) => ({
        role,
        brand: String(row.brand),
        brandKey: String(row.brand_key),
        ingredient: String(row.ingredient),
      }))
  );
  return byRole.every((members) => members.length > 0) ? { members: byRole.flat() } : null;
}

/** Box names once each: one box can play two of the three roles. */
export function tripleBrands(risk: TripleRisk): string[] {
  return [...new Set(risk.members.map((m) => m.brand))];
}
