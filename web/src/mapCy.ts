// Cytoscape drawing for the Why / Medicine map: peacock canvas, rounded readable pills, pink clash lines, muted slate non-clash lines.
import type cytoscape from 'cytoscape';
import type { MapStrings } from './i18n/medicineMap';
import { clashEdgeIds, type MapFocus } from './mapFocus';
import { wideGapFor, type MapLayout } from './mapModel';
import type { SubgraphData } from './types';

export { clashEdgeIds };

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
const SHARED_BORDER_LIGHT = '#9A6B0A';
const SHARED_BORDER_DARK = '#FFD98A';
export const CLASH_PINK = '#B51B4D';
export const PLAIN_SLATE = '#4B6370';
export const DARK_CLASH_PINK = '#F58CB1';
export const DARK_PLAIN_SLATE = '#8FA4B2';
export type MapTheme = 'light' | 'dark';

function mapPalette(theme: MapTheme) {
  return theme === 'dark'
    ? { clash: DARK_CLASH_PINK, plain: DARK_PLAIN_SLATE, focusPath: '#CFE2E1', labelFg: '#DCECEB', labelBg: '#0D2D31', sharedBorder: SHARED_BORDER_DARK }
    : { clash: CLASH_PINK, plain: PLAIN_SLATE, focusPath: '#0F595E', labelFg: '#0E2326', labelBg: '#FAFBF9', sharedBorder: SHARED_BORDER_LIGHT };
}

export function swatchFor(label: string): Swatch {
  return NODE_PALETTE[label] ?? FALLBACK;
}

/** Edge words are only drawn when the gaps are wide enough, and on big shelves only on the focused clash path. */
export function showEdgeWords(layout: MapLayout, edgeCount: number, emphasised: boolean, focusedOnly = false): boolean {
  if (layout.narrow) return false;
  if (focusedOnly) return emphasised;
  return edgeCount <= 18;
}

function nodeColors(label: string, isShared: boolean, theme: MapTheme) {
  const sw = swatchFor(label);
  if (isShared) return { bg: SHARED_BG, fg: SHARED_FG, border: mapPalette(theme).sharedBorder, shape: sw.shape };
  return { bg: sw.bg, fg: sw.fg, border: sw.bg, shape: sw.shape };
}

function nodeElements(
  data: SubgraphData,
  layout: MapLayout,
  tags: Map<string, string>,
  shared: Set<string>,
  focus?: MapFocus | null,
  theme: MapTheme = 'light'
) {
  const at = new Map(layout.placed.map((p) => [p.id, p]));
  return data.nodes.map((n) => {
    const p = at.get(n.id);
    const isShared = shared.has(n.id);
    const isFocused = !focus || focus.nodeIds.has(n.id);
    const tone = nodeColors(n.label, isShared, theme);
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
        opacity: isFocused ? 1 : 0.42,
        tagged: tags.has(n.id),
      },
      position: { x: p?.x ?? 0, y: p?.y ?? 0 },
      classes: isShared ? 'shared' : focus && isFocused ? 'focused' : '',
    };
  });
}

function edgeAppearance(
  e: SubgraphData['edges'][number],
  hot: boolean,
  clashIds: Set<string>,
  focus: MapFocus | null | undefined,
  layout: MapLayout,
  edgeCount: number,
  clashInGap: boolean,
  theme: MapTheme
) {
  const pal = mapPalette(theme);
  if (focus) {
    const inClash = focus.clashEdgeIds.has(e.id);
    const inPath = focus.edgeIds.has(e.id);
    const otherClash = !inClash && clashIds.has(e.id);
    return {
      words: showEdgeWords(layout, edgeCount, inClash, true),
      color: inClash ? pal.clash : inPath ? pal.focusPath : otherClash ? pal.clash : pal.plain,
      width: hot ? 5 : inClash ? 4 : inPath ? 3 : otherClash ? 2 : 1.5,
      opacity: inClash ? 1 : inPath ? 0.95 : otherClash ? 0.25 : 0.2,
      zIndex: inClash ? 10 : inPath ? 6 : 1,
    };
  }
  const emphasised = clashIds.has(e.id);
  const quiet = clashInGap && !emphasised && e.rel !== 'CONTAINS' && e.rel !== 'HAS';
  return {
    words: !quiet && showEdgeWords(layout, edgeCount, emphasised, false),
    color: emphasised ? pal.clash : pal.plain,
    width: hot ? 5 : emphasised ? 4 : 2.5,
    opacity: 1,
    zIndex: emphasised ? 5 : 1,
  };
}

function edgeElements(
  data: SubgraphData,
  layout: MapLayout,
  s: MapStrings,
  shared: Set<string>,
  focus?: MapFocus | null,
  theme: MapTheme = 'light'
) {
  const col = new Map(layout.placed.map((p) => [p.id, p]));
  const clashIds = clashEdgeIds(data, shared);
  const clashInGap = data.edges.some((e) => clashIds.has(e.id) && col.get(e.source)?.col === col.get(e.target)?.col);
  return data.edges.map((e) => {
    const from = col.get(e.source)?.col ?? 0;
    const to = col.get(e.target)?.col ?? 0;
    const same = from === to;
    const hot = shared.has(e.target) && e.rel === 'CONTAINS';
    const look = edgeAppearance(e, hot, clashIds, focus, layout, data.edges.length, clashInGap, theme);
    const down = (col.get(e.target)?.y ?? 0) > (col.get(e.source)?.y ?? 0);
    return {
      data: {
        id: e.id,
        source: e.source,
        target: e.target,
        label: look.words ? (s.relLabel[e.rel] ?? e.rel.toLowerCase().replace(/_/g, ' ')) : '',
        color: look.color,
        width: look.width,
        opacity: look.opacity,
        zIndex: look.zIndex,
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
  shared: Set<string>,
  focus?: MapFocus | null,
  theme: MapTheme = 'light'
) {
  return [...nodeElements(data, layout, tags, shared, focus, theme), ...edgeElements(data, layout, s, shared, focus, theme)];
}

function pillStyleFor(font: number): cytoscape.Css.Node {
  return {
    label: 'data(label)', 'text-valign': 'center', 'text-halign': 'center', 'text-wrap': 'wrap',
    'text-max-width': '1000px', 'line-height': 1.25,
    'font-family': '"MC Text", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    'font-size': `${font}px`, 'font-weight': 700, color: 'data(fg)', 'background-color': 'data(bg)',
    'border-color': 'data(border)', 'border-width': 2, shape: 'data(shape)' as cytoscape.Css.NodeShape,
    'corner-radius': '24px', width: 'data(w)', height: 'data(h)', opacity: 'data(opacity)',
  } as unknown as cytoscape.Css.Node;
}

function edgeStyleFor(width: number, theme: MapTheme): cytoscape.Css.Edge {
  const pal = mapPalette(theme);
  return {
    width: 'data(width)', opacity: 'data(opacity)', 'z-index': 'data(zIndex)',
    'line-color': 'data(color)', 'target-arrow-color': 'data(color)', 'target-arrow-shape': 'triangle',
    'arrow-scale': 1.15, 'curve-style': 'bezier', label: 'data(label)',
    'font-family': '"MC Text", system-ui, -apple-system, sans-serif', 'font-size': '13px', 'font-weight': 600,
    color: pal.labelFg, 'text-wrap': 'wrap', 'text-max-width': `${Math.max(84, wideGapFor(width))}px`,
    'text-background-color': pal.labelBg, 'text-background-opacity': 0.94, 'text-background-padding': '3px',
  } as unknown as cytoscape.Css.Edge;
}

export function buildStyle(layout: MapLayout, theme: MapTheme = 'light'): cytoscape.StylesheetStyle[] {
  const pal = mapPalette(theme);
  return [
    { selector: 'node', style: pillStyleFor(layout.font) },
    { selector: 'node.shared', style: { 'border-color': pal.sharedBorder, 'border-width': 3, 'z-index': 12 } },
    { selector: 'node.focused', style: { 'border-color': pal.sharedBorder, 'border-width': 2.5, 'z-index': 12 } },
    { selector: 'edge', style: edgeStyleFor(layout.width, theme) },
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
  onTapNode: (id: string) => void,
  theme: MapTheme = 'light'
): Promise<cytoscape.Core> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  const { default: create } = await import('cytoscape');
  el.style.height = `${Math.max(layout.height, 260)}px`;
  const cy = create({
    container: el,
    elements,
    style: buildStyle(layout, theme),
    layout: { name: 'preset', fit: false },
    userPanningEnabled: false,
    userZoomingEnabled: false,
    boxSelectionEnabled: false,
    autoungrabify: true,
  });
  cy.on('tap', 'node', (evt) => onTapNode(String(evt.target.id())));
  return cy;
}
