// Cytoscape drawing for the Medicine map: fixed positions from mapModel, big plain labels, shared ingredient emphasised.
import type cytoscape from 'cytoscape';
import type { MapStrings } from './i18n/medicineMap';
import type { MapLayout } from './mapModel';
import type { SubgraphData } from './types';

export interface Swatch {
  bg: string;
  border: string;
  shape: string;
}

// White text on every background is 4.5:1 or better.
export const NODE_PALETTE: Record<string, Swatch> = {
  Brand: { bg: '#0f766e', border: '#115e59', shape: 'round-rectangle' },
  Ingredient: { bg: '#1e293b', border: '#0f172a', shape: 'round-rectangle' },
  Enzyme: { bg: '#6d28d9', border: '#5b21b6', shape: 'cut-rectangle' },
  Food: { bg: '#c2410c', border: '#9a3412', shape: 'round-rectangle' },
  DrugClass: { bg: '#1d4ed8', border: '#1e40af', shape: 'round-rectangle' },
  Condition: { bg: '#047857', border: '#065f46', shape: 'round-rectangle' },
  Person: { bg: '#475569', border: '#334155', shape: 'round-rectangle' },
};
const FALLBACK: Swatch = { bg: '#334155', border: '#1e293b', shape: 'round-rectangle' };
const DANGER = new Set(['INTERACTS_WITH', 'INHIBITS', 'INDUCES']);
const SHARED_BORDER = '#f59e0b';
const SHARED_LINE = '#b45309';
const DANGER_LINE = '#be123c';
const PLAIN_LINE = '#475569';

export function swatchFor(label: string): Swatch {
  return NODE_PALETTE[label] ?? FALLBACK;
}

/** Edge words are only drawn when the gaps are wide enough, and not when the map is crowded. */
export function showEdgeWords(layout: MapLayout, edgeCount: number, emphasised: boolean): boolean {
  return !layout.narrow && (edgeCount <= 18 || emphasised);
}

function nodeElements(data: SubgraphData, layout: MapLayout, tags: Map<string, string>, shared: Set<string>) {
  const at = new Map(layout.placed.map((p) => [p.id, p]));
  return data.nodes.map((n) => {
    const p = at.get(n.id);
    const sw = swatchFor(n.label);
    return {
      data: { id: n.id, label: p?.lines.join('\n') ?? n.name, bg: sw.bg, border: sw.border, shape: sw.shape, w: p?.w ?? 100, h: p?.h ?? 44, tagged: tags.has(n.id) },
      position: { x: p?.x ?? 0, y: p?.y ?? 0 },
      classes: shared.has(n.id) ? 'shared' : '',
    };
  });
}

function edgeElements(data: SubgraphData, layout: MapLayout, s: MapStrings, shared: Set<string>) {
  const col = new Map(layout.placed.map((p) => [p.id, p]));
  return data.edges.map((e) => {
    const same = col.get(e.source)?.col === col.get(e.target)?.col;
    const hot = shared.has(e.target) && e.rel === 'CONTAINS';
    const emphasised = hot || DANGER.has(e.rel);
    const words = showEdgeWords(layout, data.edges.length, emphasised);
    return {
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: words ? (s.relLabel[e.rel] ?? e.rel.toLowerCase().replace(/_/g, ' ')) : '',
        color: hot ? SHARED_LINE : DANGER.has(e.rel) ? DANGER_LINE : PLAIN_LINE,
        width: hot ? 5 : DANGER.has(e.rel) ? 3.5 : 2.5,
        arc: same ? (col.get(e.source)?.w ?? 100) / 2 + 34 : 0,
      },
      classes: same ? 'arc' : '',
    };
  });
}

export function buildElements(data: SubgraphData, layout: MapLayout, s: MapStrings, tags: Map<string, string>, shared: Set<string>) {
  return [...nodeElements(data, layout, tags, shared), ...edgeElements(data, layout, s, shared)];
}

export function buildStyle(layout: MapLayout): cytoscape.StylesheetStyle[] {
  return [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        'text-valign': 'center',
        'text-halign': 'center',
        'text-wrap': 'wrap',
        'text-max-width': '400px',
        'line-height': 1.25,
        'font-family': 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        'font-size': `${layout.font}px`,
        'font-weight': 700,
        color: '#ffffff',
        'background-color': 'data(bg)',
        'border-color': 'data(border)',
        'border-width': 2,
        shape: 'data(shape)' as cytoscape.Css.NodeShape,
        width: 'data(w)',
        height: 'data(h)',
      },
    },
    { selector: 'node.shared', style: { 'border-color': SHARED_BORDER, 'border-width': 6 } },
    {
      selector: 'edge',
      style: {
        width: 'data(width)',
        'line-color': 'data(color)',
        'target-arrow-color': 'data(color)',
        'target-arrow-shape': 'triangle',
        'arrow-scale': 1.3,
        'curve-style': 'bezier',
        label: 'data(label)',
        'font-family': 'system-ui, -apple-system, "Segoe UI", sans-serif',
        'font-size': '13px',
        'font-weight': 700,
        color: '#1e293b',
        'text-wrap': 'wrap',
        'text-max-width': '104px',
        'text-background-color': '#ffffff',
        'text-background-opacity': 0.95,
        'text-background-padding': '3px',
      },
    },
    {
      selector: 'edge.arc',
      style: { 'curve-style': 'unbundled-bezier', 'control-point-distances': 'data(arc)' as unknown as number[], 'control-point-weights': [0.5] },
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
  const { default: create } = await import('cytoscape');
  el.style.height = `${layout.height}px`;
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
