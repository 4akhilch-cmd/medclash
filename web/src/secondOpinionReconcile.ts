// Reconciles the model's concerns with the clashes proved by the graph. Pure: no network, no React.
import type { AiConcern, ConcernType } from '../api/_lib/schema';
import { resolveItem, type CabinetItem } from './secondOpinionNames';
import type { ClashItem, ClashType } from './types';

export type FindingState = 'confirmed' | 'ai_only' | 'graph_only';

export interface Finding {
  id: string;
  state: FindingState;
  items: string[];
  /** Graph clashes behind a confirmed or graph-only finding. */
  clashes: ClashItem[];
  /** What the model said; empty for a graph-only finding. */
  concerns: AiConcern[];
  /** AI-only: the graph does flag these items, but for a different kind of problem. */
  otherGraphReason: boolean;
  /** A graph-only row the AI did name, but for a different reason. */
  aiNamedForAnotherReason?: boolean;
}

export interface Reconciliation {
  findings: Finding[];
  counts: Record<FindingState, number>;
  nothingFound: boolean;
}

/** Model concern types that describe the same kind of problem as each graph rule. */
const COMPATIBLE: Record<ClashType, readonly ConcernType[]> = {
  duplicate_ingredient: ['duplicate_ingredient'],
  // Two medicines of one class is also what the AI means when it calls the pair an interaction.
  same_class: ['same_class', 'drug_interaction'],
  direct_interaction: ['drug_interaction'],
  enzyme_clash: ['drug_interaction', 'food_interaction'],
  blocked_escape: ['drug_interaction', 'food_interaction'],
  food_interaction: ['food_interaction', 'drug_interaction'],
  spacing: ['timing', 'drug_interaction', 'food_interaction'],
};
/** A concern naming more items than this is too broad to confirm any particular pair. */
const MAX_ITEMS_TO_CONFIRM = 3;
const STATE_ORDER: FindingState[] = ['confirmed', 'ai_only', 'graph_only'];

interface Claim {
  concern: AiConcern;
  keys: Set<string>;
}

interface Fact {
  clash: ClashItem;
  keys: Set<string>;
}

function namesInPath(clash: ClashItem): string[] {
  return clash.path.flatMap((step) => ('label' in step && (step.label === 'Brand' || step.label === 'Food') ? [step.name] : []));
}

function clashKeys(clash: ClashItem, items: CabinetItem[]): Set<string> {
  const byName = new Map(items.map((i) => [i.name.toLowerCase(), i.key]));
  const named = [...clash.brands, ...namesInPath(clash)].map((n) => byName.get(n.toLowerCase()));
  const known = clash.brandKeys.map((k) => `b:${k}`).filter((k) => items.some((i) => i.key === k));
  return new Set([...known, ...named.filter((k): k is string => k !== undefined)]);
}

/** A blocked route names only the medicine, so its blockers come from the enzyme clashes on that medicine. */
function withBlockers(fact: Fact, facts: Fact[]): Fact {
  if (fact.clash.type !== 'blocked_escape') return fact;
  const [victim] = fact.clash.brandKeys;
  const blockers = facts.filter(
    ({ clash }) =>
      clash.type === 'enzyme_clash' &&
      clash.brandKeys[0] === victim &&
      clash.path.some((s) => 'rel' in s && s.rel === 'INHIBITS')
  );
  return { ...fact, keys: new Set([...fact.keys, ...blockers.flatMap((b) => [...b.keys])]) };
}

function sameItems(claim: Claim, fact: Fact): boolean {
  return fact.keys.size >= 2 && claim.keys.size <= MAX_ITEMS_TO_CONFIRM && [...fact.keys].every((k) => claim.keys.has(k));
}

function sameKind(claim: Claim, clash: ClashItem): boolean {
  const { type } = claim.concern;
  const aboutTiming = type === 'timing' && (clash.spacingHours ?? 0) > 0;
  return aboutTiming || COMPATIBLE[clash.type].includes(type);
}

function itemNames(keys: Set<string>, items: CabinetItem[]): string[] {
  return items.filter((i) => keys.has(i.key)).map((i) => i.name);
}

/** One finding per set of items and state, so a pair with two proofs shows as one row. */
function graphFindings(facts: Fact[], claims: Claim[], items: CabinetItem[]): Finding[] {
  const byId = new Map<string, Finding>();
  for (const fact of facts) {
    const matching = claims.filter((c) => sameItems(c, fact) && sameKind(c, fact.clash)).map((c) => c.concern);
    // The AI may name the same pair for another reason. That is not proof, but it is not silence either.
    const namedForAnotherReason = matching.length === 0 && claims.some((c) => sameItems(c, fact));
    const state: FindingState = matching.length > 0 ? 'confirmed' : 'graph_only';
    const id = `${state}:${[...fact.keys].sort().join('+')}`;
    const finding = byId.get(id) ?? {
      id,
      state,
      items: itemNames(fact.keys, items),
      clashes: [],
      concerns: [],
      otherGraphReason: false,
      aiNamedForAnotherReason: namedForAnotherReason,
    };
    finding.clashes.push(fact.clash);
    finding.concerns.push(...matching.filter((c) => !finding.concerns.includes(c)));
    byId.set(id, finding);
  }
  return [...byId.values()];
}

function aiOnlyFindings(claims: Claim[], facts: Fact[], items: CabinetItem[]): Finding[] {
  return claims.map((claim, i) => ({
    id: `ai_only:${i}`,
    state: 'ai_only' as const,
    items: claim.keys.size === claim.concern.items.length ? itemNames(claim.keys, items) : claim.concern.items,
    clashes: [],
    concerns: [claim.concern],
    otherGraphReason: facts.some((f) => sameItems(claim, f)),
  }));
}

function toClaim(concern: AiConcern, items: CabinetItem[]): Claim {
  const keys = concern.items.map((name) => resolveItem(name, items)).filter((k): k is string => k !== null);
  return { concern, keys: new Set(keys) };
}

export function reconcile(concerns: AiConcern[], clashes: ClashItem[], items: CabinetItem[]): Reconciliation {
  const claims = concerns.map((c) => toClaim(c, items));
  const plainFacts = clashes.map((clash) => ({ clash, keys: clashKeys(clash, items) }));
  const facts = plainFacts.map((f) => withBlockers(f, plainFacts));
  const fromGraph = graphFindings(facts, claims, items);
  const used = new Set(fromGraph.flatMap((f) => f.concerns));
  const unproved = claims.filter((c) => !used.has(c.concern));
  const all = [...fromGraph, ...aiOnlyFindings(unproved, facts, items)];
  const findings = STATE_ORDER.flatMap((state) => all.filter((f) => f.state === state));
  const count = (state: FindingState) => findings.filter((f) => f.state === state).length;
  return {
    findings,
    counts: { confirmed: count('confirmed'), ai_only: count('ai_only'), graph_only: count('graph_only') },
    nothingFound: findings.length === 0,
  };
}
