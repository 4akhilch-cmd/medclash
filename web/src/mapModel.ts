// Pure model for the Medicine map: which ingredient is shared, and a column layout where no two boxes overlap.
import type { SubgraphData } from './types';

type MapNode = SubgraphData['nodes'][number];
type MapEdge = SubgraphData['edges'][number];

export interface Placed {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  col: number;
  lines: string[];
}

export interface MapLayout {
  placed: Placed[];
  width: number;
  height: number;
  narrow: boolean;
  font: number;
}

export interface SharedIngredient {
  id: string;
  ingredient: string;
  medicines: string[];
}

export const NARROW_BELOW = 620;
const PAD = 18;
const ROW_GAP = 18;
const MAX_NODE_W = 260;
const NARROW_GAP = 12;
const NARROW_SIDE = 6;
const CHAR = 0.65;
const INSET_WIDE = 24;
const INSET_NARROW = 14;
const COLUMN_OF: Record<string, number> = {
  Person: 0,
  Brand: 0,
  Ingredient: 1,
  Enzyme: 2,
  DrugClass: 2,
  Meal: 0,
  Food: 1,
  Condition: 2,
};

export function columnOf(label: string): number {
  return COLUMN_OF[label] ?? 2;
}

export function textWidth(text: string, font: number): number {
  return Math.ceil(text.length * font * CHAR);
}

/** Ingredients that two or more medicines in the map contain (the double dose). */
export function sharedIngredients(data: SubgraphData): SharedIngredient[] {
  const byId = new Map(data.nodes.map((n) => [n.id, n]));
  const found = new Map<string, string[]>();
  for (const e of data.edges) {
    if (e.rel !== 'CONTAINS') continue;
    const med = byId.get(e.source);
    if (med?.label !== 'Brand') continue;
    found.set(e.target, [...(found.get(e.target) ?? []), med.name]);
  }
  return [...found.entries()]
    .filter(([, meds]) => meds.length > 1)
    .map(([id, medicines]) => ({ id, ingredient: byId.get(id)?.name ?? id, medicines }));
}

/** Greedy word wrap at spaces only — never splits a word in the middle. */
export function wrapText(text: string, maxPx: number, font: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, font) > maxPx) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/** Width a column needs to show its longest name on one line (`full`) or its longest single word (`word`). */
function columnNeeds(
  nodes: MapNode[],
  font: number,
  inset: number,
  tags: Map<string, string>
): { full: number; word: number } {
  if (!nodes.length) return { full: 0, word: 0 };
  const wordWide = (t: string) => textWidth(t, font) + inset;
  const fullWide = (t: string) => Math.max(wordWide(t.split(/\s+/).reduce((a, b) => (a.length >= b.length ? a : b), '')), Math.min(MAX_NODE_W, textWidth(t, font) + inset));
  const texts = nodes.flatMap((n) => {
    const tag = tags.get(n.id);
    return tag ? [n.name, tag] : [n.name];
  });
  const words = texts.flatMap((t) => t.split(/\s+/).filter(Boolean));
  const maxWord = words.length ? Math.max(...words.map(wordWide)) : 0;
  const maxFull = Math.max(maxWord, ...texts.map(fullWide));
  return { full: maxFull, word: maxWord };
}

/** Full width if it fits; otherwise every column keeps room for its longest word and shares what is left. */
function fitWidths(full: number[], word: number[], avail: number): number[] {
  if (total(full) <= avail) return full;
  if (total(word) >= avail) {
    const sum = Math.max(1, total(word));
    return word.map((w) => Math.floor((w * avail) / sum));
  }
  const share = (avail - total(word)) / Math.max(1, total(full) - total(word));
  return word.map((w, i) => Math.floor(w + (full[i]! - w) * share));
}

/** Space between columns: wide enough for the words on the lines ("processed by"). */
export function wideGapFor(width: number): number {
  return Math.min(112, Math.max(64, Math.round(width * 0.15)));
}

/** Picks the largest font at which every column can hold its longest single word unbroken. */
function chooseFont(
  nodes: MapNode[],
  width: number,
  narrow: boolean,
  tags: Map<string, string>
): number {
  const side = narrow ? NARROW_SIDE : PAD;
  const inset = narrow ? INSET_NARROW : INSET_WIDE;
  const gap = narrow ? NARROW_GAP : wideGapFor(width);
  const candidates = narrow ? [13, 12.5, 12, 11.5, 11, 10.5, 10] : [16, 15, 14, 13.5, 13, 12, 11];
  const fits = (font: number) => {
    const needs = [0, 1, 2].map((c) => columnNeeds(nodes.filter((n) => columnOf(n.label) === c), font, inset, tags));
    const used = needs.filter((n) => n.full > 0).length;
    return total(needs.map((n) => n.word)) <= width - 2 * side - Math.max(0, used - 1) * gap;
  };
  return candidates.find(fits) ?? candidates[candidates.length - 1]!;
}

function columnWidths(
  nodes: MapNode[],
  width: number,
  font: number,
  gap: number,
  side: number,
  inset: number,
  tags: Map<string, string>
): number[] {
  const needs = [0, 1, 2].map((c) => columnNeeds(nodes.filter((n) => columnOf(n.label) === c), font, inset, tags));
  const used = needs.filter((n) => n.full > 0).length;
  const avail = width - 2 * side - Math.max(0, used - 1) * gap;
  return fitWidths(needs.map((n) => n.full), needs.map((n) => n.word), avail);
}

function columnCentres(widths: number[], width: number, side: number): number[] {
  const used = widths.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0);
  const sum = total(widths);
  const gap = used.length > 1 ? Math.min(220, (width - 2 * side - sum) / (used.length - 1)) : 0;
  let x = (width - sum - gap * Math.max(0, used.length - 1)) / 2;
  return widths.map((w) => {
    const centre = x + w / 2;
    if (w > 0) x += w + gap;
    return centre;
  });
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

interface Item {
  id: string;
  h: number;
  want: number;
}

function byWant(a: Item, b: Item): number {
  if (a.want === b.want) return 0;
  return a.want < b.want ? -1 : 1;
}

/** Stack items top to bottom in the order given, as close to the wanted height as possible, never overlapping. */
function stack(items: Item[], centres: Map<string, number>): void {
  let bottom = PAD;
  for (const it of items) {
    const below = bottom + it.h / 2;
    const y = Number.isFinite(it.want) ? Math.max(it.want, below) : below;
    centres.set(it.id, y);
    bottom = y + it.h / 2 + ROW_GAP;
  }
}

function wantedY(id: string, nbrs: Map<string, string[]>, col: Map<string, number>, ys: Map<string, number>, same: boolean): number {
  const mine = col.get(id);
  const ys2 = (nbrs.get(id) ?? [])
    .filter((o) => (same ? col.get(o) === mine : col.get(o) !== mine) && ys.has(o))
    .map((o) => ys.get(o) as number);
  if (!ys2.length) return Number.POSITIVE_INFINITY;
  return ys2.reduce((a, b) => a + b, 0) / ys2.length + (same ? 0.5 : 0);
}

function heightOf(lines: string[], font: number): number {
  return Math.max(48, Math.round(lines.length * font * 1.35 + 22));
}

/** `tags` adds an extra line of text to a node (for example: in 2 medicines). */
export function layoutMap(data: SubgraphData, width: number, tags: Map<string, string> = new Map()): MapLayout {
  const narrow = width < NARROW_BELOW;
  const font = chooseFont(data.nodes, width, narrow, tags);
  const side = narrow ? NARROW_SIDE : PAD;
  const inset = narrow ? INSET_NARROW : INSET_WIDE;
  const gap = narrow ? NARROW_GAP : wideGapFor(width);
  const widths = columnWidths(data.nodes, width, font, gap, side, inset, tags);
  const xs = columnCentres(widths, width, side);
  const col = new Map(data.nodes.map((n) => [n.id, columnOf(n.label)]));
  const sized = new Map(
    data.nodes.map((n) => {
      const inner = Math.max(20, widths[columnOf(n.label)]! - inset);
      const tag = tags.get(n.id);
      const lines = [...wrapText(n.name, inner, font), ...(tag ? wrapText(tag, inner, font - 1) : [])];
      return [n.id, { n, lines, h: heightOf(lines, font) }];
    })
  );
  const ys = assignRows(data, col, (id) => sized.get(id)?.h ?? 44);
  const placed = data.nodes.map((n) => {
    const s = sized.get(n.id)!;
    const c = columnOf(n.label);
    return { id: n.id, x: xs[c]!, y: ys.get(n.id) ?? PAD, w: widths[c]!, h: s.h, col: c, lines: s.lines };
  });
  const bottom = Math.max(0, ...placed.map((p) => p.y + p.h / 2));
  return { placed, width, height: Math.ceil(bottom + PAD), narrow, font };
}

/** Order column-0 brands so medicines sharing an ingredient sit together at the top, avoiding crossings. */
function brandRank(data: SubgraphData, nbrs: Map<string, string[]>, col: Map<string, number>): Map<string, number> {
  const sharedIds = new Set(sharedIngredients(data).map((s) => s.id));
  const brands = data.nodes.filter((n) => col.get(n.id) === 0);
  const hasShared = (id: string) => (nbrs.get(id) ?? []).some((o) => sharedIds.has(o));
  const sorted = [...brands].sort((a, b) => Number(hasShared(b.id)) - Number(hasShared(a.id)));
  return new Map(sorted.map((n, i) => [n.id, i]));
}

/** Ingredients first (shared ingredient at the top, then grouped by medicine), then outer columns follow their links. */
function assignRows(data: SubgraphData, col: Map<string, number>, rowH: (id: string) => number): Map<string, number> {
  const nbrs = neighbours(data.edges, col);
  const ys = new Map<string, number>();
  const sharedIds = new Set(sharedIngredients(data).map((s) => s.id));
  const order = new Map(data.nodes.map((n, i) => [n.id, i]));
  const bRank = brandRank(data, nbrs, col);
  const firstOwner = (id: string) =>
    Math.min(...(nbrs.get(id) ?? []).filter((o) => col.get(o) === 0).map((o) => bRank.get(o) ?? 9999), 9999);
  const mid: Item[] = data.nodes
    .filter((n) => columnOf(n.label) === 1)
    .map((n) => ({
      id: n.id,
      h: rowH(n.id),
      want: (sharedIds.has(n.id) ? -1 : firstOwner(n.id)) * 1000 + (order.get(n.id) ?? 0),
    }));
  stack(mid.sort(byWant).map((it) => ({ ...it, want: Number.NEGATIVE_INFINITY })), ys);
  for (const c of [0, 2]) placeColumn(data.nodes.filter((n) => columnOf(n.label) === c), col, nbrs, ys, rowH);
  return ys;
}

/** Items linked to the middle column go near their links; the rest (foods, people) sit right under their partner. */
function placeColumn(
  nodes: MapNode[],
  col: Map<string, number>,
  nbrs: Map<string, string[]>,
  ys: Map<string, number>,
  rowH: (id: string) => number
): void {
  const items = nodes.map((n) => ({ id: n.id, h: rowH(n.id), want: wantedY(n.id, nbrs, col, ys, false) }));
  const anchored = items.filter((i) => Number.isFinite(i.want)).sort(byWant);
  stack(anchored, ys);
  const followers = items
    .filter((i) => !Number.isFinite(i.want))
    .map((i) => ({ ...i, want: wantedY(i.id, nbrs, col, ys, true) }));
  const settled = anchored.map((i) => ({ ...i, want: ys.get(i.id) as number }));
  stack([...settled, ...followers].sort(byWant), ys);
}

/** Merges the neighbours of an opened node into the map and says how many new items appeared. */
export function mergeSubgraph(prev: SubgraphData, extra: SubgraphData): { data: SubgraphData; added: number } {
  const nodes = new Map(prev.nodes.map((n) => [n.id, n]));
  const edges = new Map(prev.edges.map((e) => [e.id, e]));
  let added = 0;
  for (const n of extra.nodes) {
    if (nodes.has(n.id)) continue;
    nodes.set(n.id, n);
    added += 1;
  }
  for (const e of extra.edges) if (!edges.has(e.id)) edges.set(e.id, e);
  return { data: { nodes: [...nodes.values()], edges: [...edges.values()] }, added };
}
