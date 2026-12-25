// Vertical row placement helpers for the Medicine map: keeps related rows together with clean vertical breathing room.
import type { SubgraphData } from './types';

type MapNode = SubgraphData['nodes'][number];
type MapEdge = SubgraphData['edges'][number];

interface Item {
  id: string;
  h: number;
  want: number;
}

function byWant(a: Item, b: Item): number {
  if (a.want === b.want) return 0;
  return a.want < b.want ? -1 : 1;
}

function neighbours(edges: MapEdge[], col: Map<string, number>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const e of edges) {
    if (!col.has(e.source) || !col.has(e.target)) continue;
    out.set(e.source, [...(out.get(e.source) ?? []), e.target]);
    out.set(e.target, [...(out.get(e.target) ?? []), e.source]);
  }
  return out;
}

function stack(items: Item[], centres: Map<string, number>, pad: number, rowGap: number): void {
  let bottom = pad;
  for (const it of items) {
    const below = bottom + it.h / 2;
    const y = Number.isFinite(it.want) ? Math.max(it.want, below) : below;
    centres.set(it.id, y);
    bottom = y + it.h / 2 + rowGap;
  }
}

function wantedY(
  id: string,
  nbrs: Map<string, string[]>,
  col: Map<string, number>,
  ys: Map<string, number>,
  same: boolean
): number {
  const mine = col.get(id);
  const ys2 = (nbrs.get(id) ?? [])
    .filter((o) => (same ? col.get(o) === mine : col.get(o) !== mine) && ys.has(o))
    .map((o) => ys.get(o) as number);
  if (!ys2.length) return Number.POSITIVE_INFINITY;
  return ys2.reduce((a, b) => a + b, 0) / ys2.length + (same ? 0.5 : 0);
}

function brandRank(
  data: SubgraphData,
  nbrs: Map<string, string[]>,
  col: Map<string, number>,
  sharedIds: Set<string>
): Map<string, number> {
  const brands = data.nodes.filter((n) => col.get(n.id) === 0);
  const hasShared = (id: string) => (nbrs.get(id) ?? []).some((o) => sharedIds.has(o));
  const sorted = [...brands].sort((a, b) => Number(hasShared(b.id)) - Number(hasShared(a.id)));
  return new Map(sorted.map((n, i) => [n.id, i]));
}

function placeColumn(
  nodes: MapNode[],
  col: Map<string, number>,
  nbrs: Map<string, string[]>,
  ys: Map<string, number>,
  rowH: (id: string) => number,
  pad: number,
  rowGap: number
): void {
  const items = nodes.map((n) => ({ id: n.id, h: rowH(n.id), want: wantedY(n.id, nbrs, col, ys, false) }));
  const anchored = items.filter((i) => Number.isFinite(i.want)).sort(byWant);
  stack(anchored, ys, pad, rowGap);
  const followers = items
    .filter((i) => !Number.isFinite(i.want))
    .map((i) => ({ ...i, want: wantedY(i.id, nbrs, col, ys, true) }));
  const settled = anchored.map((i) => ({ ...i, want: ys.get(i.id) as number }));
  stack([...settled, ...followers].sort(byWant), ys, pad, rowGap);
}

/** Places ingredients first (shared at top, grouped by medicine), then aligns outer columns to their links. */
export function assignMapRows(
  data: SubgraphData,
  col: Map<string, number>,
  sharedIds: Set<string>,
  rowH: (id: string) => number,
  pad: number,
  rowGap: number
): Map<string, number> {
  const nbrs = neighbours(data.edges, col);
  const ys = new Map<string, number>();
  const order = new Map(data.nodes.map((n, i) => [n.id, i]));
  const bRank = brandRank(data, nbrs, col, sharedIds);
  const firstOwner = (id: string) =>
    Math.min(...(nbrs.get(id) ?? []).filter((o) => col.get(o) === 0).map((o) => bRank.get(o) ?? 9999), 9999);
  const mid: Item[] = data.nodes
    .filter((n) => col.get(n.id) === 1)
    .map((n) => ({
      id: n.id,
      h: rowH(n.id),
      want: (sharedIds.has(n.id) ? -1 : firstOwner(n.id)) * 1000 + (order.get(n.id) ?? 0),
    }));
  stack(mid.sort(byWant).map((it) => ({ ...it, want: Number.NEGATIVE_INFINITY })), ys, pad, rowGap);
  for (const c of [0, 2]) {
    placeColumn(data.nodes.filter((n) => col.get(n.id) === c), col, nbrs, ys, rowH, pad, rowGap);
  }
  return ys;
}
