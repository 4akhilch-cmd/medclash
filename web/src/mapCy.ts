// Cytoscape drawing for the Why / Medicine map: peacock canvas, rounded readable pills, pink clash lines, muted slate non-clash lines.
import type cytoscape from 'cytoscape';
import type { MapStrings } from './i18n/medicineMap';
import { wideGapFor, type MapLayout } from './mapModel';
import type { SubgraphData } from './types';

export interface Swatch {
  bg: string;
  fg: string;
  border: string;
  shape: string;
}

// Every foreground/background pair is >= 4.5:1 contrast.
export const NODE_PALETTE: Record<string, Swatch> = {
  Brand: { bg: '#C3282F', fg: '#FFFFFF', border: '#C3282F', shape: 'round-rectangle' },
  Ingredient: { bg: '#146C6E', fg: '#FFFFFF', border: '#1F8B8D', shape: 'round-rectangle' },
  Enzyme: { bg: '#1D5A73', fg: '#FFFFFF', border: '#2E7996', shape: 'round-rectangle' },
  Food: { bg: '#B45309', fg: '#FFFFFF', border: '#D97706', shape: 'round-rectangle' },
  Meal: { bg: '#8A4B00', fg: '#FFFFFF', border: '#C27A1A', shape: 'round-rectangle' },
  DrugClass: { bg: '#4B5563', fg: '#FFFFFF', border: '#7B8694', shape: 'round-rectangle' },
  Condition: { bg: '#0E7A53', fg: '#FFFFFF', border: '#169C6B', shape: 'round-rectangle' },
  Person: { bg: '#0F5F63', fg: '#FFFFFF', border: '#2A878B', shape: 'round-rectangle' },
};

const FALLBACK: Swatch = { bg: '#146C6E', fg: '#FFFFFF', border: '#238C8E', shape: 'round-rectangle' };
const SHARED_BG = '#F7B52C';
const SHARED_FG = '#04272B';
const SHARED_BORDER = '#FFD98A';
export const CLASH_PINK = '#F58CB1';
export const PLAIN_SLATE = '#8FA4B2';

export function swatchFor(label: string): Swatch {
  return NODE_PALETTE[label] ?? FALLBACK;
}

/** Edge words are only drawn when the gaps are wide enough, and not when the map is crowded. */
export function showEdgeWords(layout: MapLayout, edgeCount: number, emphasised: boolean): boolean {
  return !layout.narrow && (edgeCount <= 18 || emphasised);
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

function nodeColors(label: string, isShared: boolean) {
  const sw = swatchFor(label);
  if (isShared) return { bg: SHARED_BG, fg: SHARED_FG, border: SHARED_BORDER, shape: sw.shape };
  return { bg: sw.bg, fg: sw.fg, border: sw.bg, shape: sw.shape };
}

function nodeElements(data: SubgraphData, layout: MapLayout, tags: Map<string, string>, shared: Set<string>) {
  const at = new Map(layout.placed.map((p) => [p.id, p]));
  return data.nodes.map((n) => {
    const p = at.get(n.id);
    const isShared = shared.has(n.id);
    const tone = nodeColors(n.label, isShared);
    return {
      data: {
        id: n.id,
        label: p?.lines.join('\n') ?? n.name,
        bg: tone.bg,
        fg: tone.fg,
        border: tone.border,
        shape: tone.shape,
        w: p?.w ?? 120,
        h: p?.h ?? 48,
        tagged: tags.has(n.id),
      },
      position: { x: p?.x ?? 0, y: p?.y ?? 0 },
      classes: isShared ? 'shared' : '',
    };
  });
}

function edgeElements(data: SubgraphData, layout: MapLayout, s: MapStrings, shared: Set<string>) {
  const col = new Map(layout.placed.map((p) => [p.id, p]));
  const clashIds = clashEdgeIds(data, shared);
  const clashInGap = data.edges.some((e) => clashIds.has(e.id) && col.get(e.source)?.col === col.get(e.target)?.col);
  return data.edges.map((e) => {
    const from = col.get(e.source)?.col ?? 0;
    const to = col.get(e.target)?.col ?? 0;
    const same = from === to;
    const hot = shared.has(e.target) && e.rel === 'CONTAINS';
    const emphasised = clashIds.has(e.id);
    const quiet = clashInGap && !emphasised && e.rel !== 'CONTAINS' && e.rel !== 'HAS';
    const words = !quiet && showEdgeWords(layout, data.edges.length, emphasised);
    const down = (col.get(e.target)?.y ?? 0) > (col.get(e.source)?.y ?? 0);
    return {
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: words ? (s.relLabel[e.rel] ?? e.rel.toLowerCase().replace(/_/g, ' ')) : '',
        color: emphasised ? CLASH_PINK : PLAIN_SLATE,
        width: hot ? 5 : emphasised ? 4 : 2.5,
        arc: same ? wideGapFor(layout.width) * (down ? -1 : 1) : 0,
      },
      classes: same ? 'arc' : to > from ? 'forward' : 'back',
    };
  });
}

export function buildElements(
  data: SubgraphData,
  layout: MapLayout,
  s: MapStrings,
  tags: Map<string, string>,
  shared: Set<string>
) {
  return [...nodeElements(data, layout, tags, shared), ...edgeElements(data, layout, s, shared)];
}

export function buildStyle(layout: MapLayout): cytoscape.StylesheetStyle[] {
  const pillStyle = {
    label: 'data(label)',
    'text-valign': 'center',
    'text-halign': 'center',
    'text-wrap': 'wrap',
    'text-max-width': '1000px',
    'line-height': 1.25,
    'font-family': '"MC Text", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    'font-size': `${layout.font}px`,
    'font-weight': 700,
    color: 'data(fg)',
    'background-color': 'data(bg)',
    'border-color': 'data(border)',
    'border-width': 2,
    shape: 'data(shape)' as cytoscape.Css.NodeShape,
    'corner-radius': '24px',
    width: 'data(w)',
    height: 'data(h)',
  } as unknown as cytoscape.Css.Node;

  return [
    { selector: 'node', style: pillStyle },
    { selector: 'node.shared', style: { 'border-color': SHARED_BORDER, 'border-width': 3 } },
    {
      selector: 'edge',
      style: {
        width: 'data(width)',
        'line-color': 'data(color)',
        'target-arrow-color': 'data(color)',
        'target-arrow-shape': 'triangle',
        'arrow-scale': 1.15,
        'curve-style': 'bezier',
        label: 'data(label)',
        'font-family': '"MC Text", system-ui, -apple-system, sans-serif',
        'font-size': '13px',
        'font-weight': 600,
        color: '#DCECEB',
        'text-wrap': 'wrap',
        'text-max-width': `${Math.max(84, wideGapFor(layout.width))}px`,
        'text-background-color': '#07393E',
        'text-background-opacity': 0.92,
        'text-background-padding': '3px',
      },
    },
    // Lines leave and enter at the sides, so their words sit in the gap and never under a box.
    { selector: 'edge.forward', style: { 'source-endpoint': '90deg', 'target-endpoint': '270deg' } },
    { selector: 'edge.back', style: { 'source-endpoint': '270deg', 'target-endpoint': '90deg' } },
    {
      selector: 'edge.arc',
      style: {
        'curve-style': 'unbundled-bezier',
        'control-point-distances': 'data(arc)' as unknown as number[],
        'control-point-weights': [0.5],
        'text-margin-x': 44,
        'source-endpoint': '90deg',
        'target-endpoint': '90deg',
      },
    },
  ];
}

/** Draws the map at its natural size: the page scrolls, the map never needs panning or zooming. */
export async function drawMap(
  el: HTMLElement,
  elements: cytoscape.ElementDefinition[],
  layout: MapLayout,
  onTapNode: (id: string) => void
): Promise<cytoscape.Core> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  const { default: create } = await import('cytoscape');
  el.style.height = `${Math.max(layout.height, 260)}px`;
  const cy = create({
    container: el,
    elements,
    style: buildStyle(layout),
    layout: { name: 'preset', fit: false },
    userPanningEnabled: false,
    userZoomingEnabled: false,
    boxSelectionEnabled: false,
    autoungrabify: true,
  });
  cy.on('tap', 'node', (evt) => onTapNode(String(evt.target.id())));
  return cy;
}
