// Medicine map tab: how the medicines in the cabinet connect, in plain words (raw names live under "Under the hood").
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type cytoscape from 'cytoscape';
import { Network, RotateCcw } from 'lucide-react';
import type { Lang } from '../i18n';
import { edgeSentence, MAP_STRINGS, type MapStrings } from '../i18n/medicineMap';
import { buildElements, drawMap, swatchFor } from '../mapCy';
import { layoutMap, mergeSubgraph, NARROW_BELOW, sharedIngredients, type SharedIngredient } from '../mapModel';
import type { SubgraphData } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import '../styles/medicine-map.css';

interface GraphExplorerProps {
  db: MedClashWorkerClient;
  brandKeys: string[];
  foodKeys: string[];
  lang?: Lang;
}

const EMPTY: SubgraphData = { nodes: [], edges: [] };
const REL_ORDER = ['CONTAINS', 'IN_CLASS', 'METABOLIZED_BY', 'INTERACTS_WITH', 'INHIBITS', 'INDUCES'];

function useWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const read = () => setWidth(Math.round(ref.current?.clientWidth ?? 0));
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [ref]);
  return width;
}

function MapLegend({ data, s, hasShared }: { data: SubgraphData; s: MapStrings; hasShared: boolean }) {
  const labels = [...new Set(data.nodes.map((n) => n.label))];
  return (
    <ul className="explorer-legend" aria-label={s.legendLabel}>
      {labels.map((label) => (
        <li key={label} className="legend-item">
          <span className="legend-dot" style={{ backgroundColor: swatchFor(label).bg }} aria-hidden="true" />
          {s.types[label] ?? label}
        </li>
      ))}
      {hasShared && (
        <li className="legend-item">
          <span className="legend-dot legend-dot-shared" aria-hidden="true" />
          {s.sharedTag(2)}
        </li>
      )}
    </ul>
  );
}

function MapFacts({ data, s, narrow }: { data: SubgraphData; s: MapStrings; narrow: boolean }) {
  const name = new Map(data.nodes.map((n) => [n.id, n.name]));
  const rank = (rel: string) => (REL_ORDER.includes(rel) ? REL_ORDER.indexOf(rel) : REL_ORDER.length);
  const edges = [...data.edges].sort((a, b) => rank(a.rel) - rank(b.rel));
  return (
    <details className="explorer-facts" open={narrow} data-testid="map-facts">
      <summary>{s.listTitle(edges.length)}</summary>
      {narrow && <p className="explorer-note">{s.noLabelsNote}</p>}
      <ul>
        {edges.map((e) => (
          <li key={e.id}>{edgeSentence(s, e.rel, name.get(e.source) ?? e.source, name.get(e.target) ?? e.target)}</li>
        ))}
      </ul>
    </details>
  );
}

function MapHood({ data, s }: { data: SubgraphData; s: MapStrings }) {
  return (
    <details className="explorer-hood">
      <summary>{s.underHood}</summary>
      <p>{s.rawCounts(data.nodes.length, data.edges.length)}</p>
    </details>
  );
}

function SharedBanner({ shared, s }: { shared: SharedIngredient[]; s: MapStrings }) {
  if (!shared.length) return null;
  return (
    <div className="explorer-shared" role="note" data-testid="map-shared">
      {shared.map((x) => (
        <p key={x.id}>{s.sharedBanner(x.ingredient, x.medicines)}</p>
      ))}
    </div>
  );
}

/** Loads the cabinet's connections and lets a tapped item pull in its neighbours. */
function useMapData(db: MedClashWorkerClient, brandKeys: string[], foodKeys: string[]) {
  const dataRef = useRef<SubgraphData>(EMPTY);
  const [data, setData] = useState<SubgraphData>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(() => {
    void db.getCabinetSubgraph(brandKeys, foodKeys).then((initial) => {
      dataRef.current = initial;
      setData(initial);
      setNote('');
      setLoaded(true);
    });
  }, [db, brandKeys, foodKeys]);
  useEffect(load, [load]);
  const open = useCallback(
    async (id: string, s: MapStrings) => {
      const node = dataRef.current.nodes.find((n) => n.id === id);
      if (!node) return;
      const merged = mergeSubgraph(dataRef.current, await db.expandNodeNeighbours(node.label, node.name));
      dataRef.current = merged.data;
      setData(merged.data);
      setNote(s.expanded(s.types[node.label] ?? node.label, node.name, merged.added));
    },
    [db]
  );
  return { data, loaded, note, load, open };
}

/** Draws the map into `canvas` whenever the data, width or language changes. */
function useMapDrawing(canvas: RefObject<HTMLElement | null>, data: SubgraphData, width: number, s: MapStrings, onOpen: (id: string) => void) {
  const shared = sharedIngredients(data);
  const key = shared.map((x) => `${x.id}=${x.medicines.length}`).join('|');
  useEffect(() => {
    const el = canvas.current;
    if (!el || width === 0 || data.nodes.length === 0) return;
    const found = sharedIngredients(data);
    const tags = new Map(found.map((x) => [x.id, s.sharedTag(x.medicines.length)]));
    const layout = layoutMap(data, width, tags);
    const elements = buildElements(data, layout, s, tags, new Set(found.map((x) => x.id)));
    let cy: cytoscape.Core | null = null;
    let stale = false;
    void drawMap(el, elements, layout, onOpen).then((made) => {
      if (stale) made.destroy();
      else cy = made;
    });
    return () => {
      stale = true;
      cy?.destroy();
    };
    // `key` stands for the shared-ingredient list, which is derived from `data`.
  }, [canvas, data, width, s, onOpen, key]);
  return shared;
}

export function GraphExplorer({ db, brandKeys, foodKeys, lang = 'en' }: GraphExplorerProps) {
  const s = MAP_STRINGS[lang];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const width = useWidth(cardRef);
  const { data, loaded, note, load, open } = useMapData(db, brandKeys, foodKeys);
  const onOpen = useCallback((id: string) => void open(id, s), [open, s]);
  const shared = useMapDrawing(canvasRef, data, width, s, onOpen);
  const has = data.nodes.length > 0;
  return (
    <div className="explorer-card" ref={cardRef} data-testid="medicine-map">
      <div className="explorer-toolbar">
        <div className="explorer-title-group">
          <h2 className="section-title">
            <Network size={17} aria-hidden="true" />
            {s.title}
          </h2>
          <span className="explorer-hint">{s.hint}</span>
        </div>
        <button type="button" className="cypher-toggle-btn explorer-btn" onClick={load}>
          <RotateCcw size={16} aria-hidden="true" />
          {s.reset}
        </button>
      </div>
      <SharedBanner shared={shared} s={s} />
      {has && <MapLegend data={data} s={s} hasShared={shared.length > 0} />}
      {has ? (
        <div ref={canvasRef} className="explorer-canvas" role="region" tabIndex={0} aria-label={s.canvasLabel} />
      ) : (
        <div className="explorer-empty">{loaded ? s.empty : s.loading}</div>
      )}
      <div className="explorer-status-bar" role="status" hidden={!note}>
        {note}
      </div>
      {has && <MapFacts data={data} s={s} narrow={width > 0 && width < NARROW_BELOW} />}
      {has && <MapHood data={data} s={s} />}
    </div>
  );
}

export default GraphExplorer;
