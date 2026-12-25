// Pure helper that maps the hero/selected warning finding to its exact subgraph nodes and edges so big shelves stay readable.
import type { WarningFinding } from './findingsModel';
import { localizeClash, type Lang } from './i18n';
import { BRAIN_LOAD_STRINGS } from './i18n/brainLoad';
import { TRIPLE_RISK_STRINGS } from './i18n/tripleRisk';
import type { ClashItem, SubgraphData } from './types';

export interface MapFocus {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
  clashEdgeIds: Set<string>;
  title: string;
}

const CROWDED_EDGES = 16;
const CROWDED_BRANDS = 5;

export function isCrowdedMap(data: SubgraphData): boolean {
  const brandCount = data.nodes.filter((n) => n.label === 'Brand').length;
  return data.edges.length > CROWDED_EDGES || brandCount >= CROWDED_BRANDS;
}

function cabinetItemIds(data: SubgraphData): Set<string> {
  const ids = new Set<string>();
  for (const n of data.nodes) if (n.label === 'Food') ids.add(n.id);
  for (const e of data.edges) if (e.rel === 'CONTAINS') ids.add(e.target);
  return ids;
}

/** Returns only edges that actually participate in a clash in this cabinet (never lone enzyme edges). */
export function clashEdgeIds(data: SubgraphData, shared: Set<string>): Set<string> {
  const active = cabinetItemIds(data);
  const metab = new Map<string, Set<string>>();
  const mods = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, k: string, v: string) => {
    (map.get(k) ?? map.set(k, new Set()).get(k)!).add(v);
  };
  for (const e of data.edges) {
    if (e.rel === 'METABOLIZED_BY') add(metab, e.target, e.source);
    else if (e.rel === 'INHIBITS' || e.rel === 'INDUCES') add(mods, e.target, e.source);
  }
  const out = new Set<string>();
  for (const e of data.edges) {
    if (e.rel === 'CONTAINS' && shared.has(e.target)) out.add(e.id);
    else if ((e.rel === 'INTERACTS_WITH' || e.rel === 'SPACE_APART') && active.has(e.source) && active.has(e.target)) {
      out.add(e.id);
    } else if ((e.rel === 'INHIBITS' || e.rel === 'INDUCES') && [...(metab.get(e.target) ?? [])].some((v) => v !== e.source)) {
      out.add(e.id);
    } else if (e.rel === 'METABOLIZED_BY' && [...(mods.get(e.target) ?? [])].some((m) => m !== e.source)) {
      out.add(e.id);
    }
  }
  return out;
}

function addEdge(edge: SubgraphData['edges'][number], nodeIds: Set<string>, edgeIds: Set<string>, clashEdgeIds?: Set<string>) {
  edgeIds.add(edge.id);
  nodeIds.add(edge.source);
  nodeIds.add(edge.target);
  clashEdgeIds?.add(edge.id);
}

function addOwners(data: SubgraphData, targetIds: Set<string>, nodeIds: Set<string>, edgeIds: Set<string>) {
  for (const e of data.edges) {
    if ((e.rel === 'CONTAINS' || e.rel === 'HAS') && targetIds.has(e.target)) {
      addEdge(e, nodeIds, edgeIds);
    }
  }
}

function collectBlockedEscape(data: SubgraphData, clash: ClashItem, nodeIds: Set<string>, edgeIds: Set<string>, clashEdgeIds: Set<string>) {
  const brandIds = new Set(clash.brands.map((b) => `Brand:${b}`));
  const pathIngs = new Set(clash.path.filter((s) => 'label' in s && s.label === 'Ingredient').map((s) => `Ingredient:${(s as { name: string }).name}`));
  const subIds = new Set<string>();
  for (const e of data.edges) {
    if (e.rel !== 'CONTAINS' || !brandIds.has(e.source)) continue;
    if (pathIngs.size > 0 && !pathIngs.has(e.target)) continue;
    addEdge(e, nodeIds, edgeIds);
    subIds.add(e.target);
  }
  const enzymes = new Set<string>();
  for (const e of data.edges) {
    if (e.rel === 'METABOLIZED_BY' && subIds.has(e.source)) {
      addEdge(e, nodeIds, edgeIds, clashEdgeIds);
      enzymes.add(e.target);
    }
  }
  const blockers = new Set<string>();
  for (const e of data.edges) {
    if ((e.rel === 'INHIBITS' || e.rel === 'INDUCES') && enzymes.has(e.target) && !subIds.has(e.source)) {
      addEdge(e, nodeIds, edgeIds, clashEdgeIds);
      blockers.add(e.source);
    }
  }
  addOwners(data, blockers, nodeIds, edgeIds);
}

function collectPairClash(data: SubgraphData, clash: ClashItem, nodeIds: Set<string>, edgeIds: Set<string>, clashEdgeIds: Set<string>) {
  const names = new Set<string>();
  for (const b of clash.brands) names.add(`Brand:${b}`);
  for (const step of clash.path) {
    if ('label' in step) names.add(`${step.label}:${step.name}`);
  }
  const valid = new Set(data.nodes.map((n) => n.id));
  const matched = new Set([...names].filter((id) => valid.has(id)));
  const isDup = clash.type === 'duplicate_ingredient';
  for (const e of data.edges) {
    if (!matched.has(e.source) || !matched.has(e.target)) continue;
    const isClashEdge = isDup ? e.rel === 'CONTAINS' : e.rel !== 'CONTAINS' && e.rel !== 'HAS';
    addEdge(e, nodeIds, edgeIds, isClashEdge ? clashEdgeIds : undefined);
  }
  addOwners(data, matched, nodeIds, edgeIds);
}

function collectMembers(data: SubgraphData, brandNames: string[], ingNames: string[], nodeIds: Set<string>, edgeIds: Set<string>, clashEdgeIds: Set<string>) {
  const bSet = new Set(brandNames.map((b) => `Brand:${b}`));
  const iSet = new Set(ingNames.map((i) => `Ingredient:${i}`));
  for (const e of data.edges) {
    if (e.rel === 'CONTAINS' && bSet.has(e.source) && iSet.has(e.target)) {
      addEdge(e, nodeIds, edgeIds);
    } else if ((e.rel === 'INTERACTS_WITH' || e.rel === 'SPACE_APART') && iSet.has(e.source) && iSet.has(e.target)) {
      addEdge(e, nodeIds, edgeIds, clashEdgeIds);
    }
  }
  if (clashEdgeIds.size === 0) {
    for (const id of edgeIds) clashEdgeIds.add(id);
  }
}

export function focusForFinding(data: SubgraphData, finding: WarningFinding | null, lang: Lang): MapFocus | null {
  if (!finding) return null;
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  const clashEdgeIds = new Set<string>();
  let title = '';

  if (finding.kind === 'triple') {
    title = TRIPLE_RISK_STRINGS[lang].sheetHeading;
    collectMembers(
      data,
      finding.triple.members.map((m) => m.brand),
      finding.triple.members.map((m) => m.ingredient),
      nodeIds,
      edgeIds,
      clashEdgeIds
    );
  } else if (finding.kind === 'brain') {
    title = BRAIN_LOAD_STRINGS[lang].sheetHeading;
    collectMembers(
      data,
      finding.brain.members.map((m) => m.brand),
      finding.brain.members.map((m) => m.ingredient),
      nodeIds,
      edgeIds,
      clashEdgeIds
    );
  } else {
    title = localizeClash(finding.group.lead, lang).title;
    for (const clash of [finding.group.lead, ...finding.group.others]) {
      if (clash.type === 'blocked_escape') collectBlockedEscape(data, clash, nodeIds, edgeIds, clashEdgeIds);
      else collectPairClash(data, clash, nodeIds, edgeIds, clashEdgeIds);
    }
  }

  return edgeIds.size > 0 ? { nodeIds, edgeIds, clashEdgeIds, title } : null;
}
