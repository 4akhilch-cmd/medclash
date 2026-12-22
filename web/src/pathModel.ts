// Turns a raw clash path (node, edge, node, ...) into nodes and directed links the diagram can draw.
import type { PathEdgeStep, PathNodeStep, PathStep } from './types';

export interface PathLink {
  rel: string;
  /** True when the arrow points from the right-hand node back to the left-hand one. */
  incoming: boolean;
  /** True for the links that cause the clash, as opposed to plain "contains" links. */
  isClash: boolean;
}

export interface PathModel {
  nodes: PathNodeStep[];
  /** links[i] joins nodes[i] and nodes[i + 1]. */
  links: PathLink[];
}

const CLASH_RELS = new Set(['INTERACTS_WITH', 'INHIBITS', 'INDUCES', 'SPACE_APART']);

function toLink(edge: PathEdgeStep | undefined): PathLink {
  const raw = edge?.rel ?? 'RELATED';
  const reversed = raw.endsWith('_REV');
  const rel = reversed ? raw.slice(0, -4) : raw;
  return { rel, incoming: reversed || edge?.dir === 'in', isClash: CLASH_RELS.has(rel) };
}

export function buildPathModel(path: PathStep[]): PathModel {
  const nodes: PathNodeStep[] = [];
  const links: PathLink[] = [];
  let edge: PathEdgeStep | undefined;
  for (const step of path) {
    if ('rel' in step) {
      edge = step;
      continue;
    }
    if (nodes.length > 0) links.push(toLink(edge));
    nodes.push(step);
    edge = undefined;
  }
  return { nodes, links };
}

/** Subject and object of link i, following the arrow. */
export function linkEnds(model: PathModel, i: number): { from: string; to: string } {
  const left = model.nodes[i]?.name ?? '';
  const right = model.nodes[i + 1]?.name ?? '';
  return model.links[i]?.incoming ? { from: right, to: left } : { from: left, to: right };
}
