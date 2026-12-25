// Why screen: peacock Cytoscape graph on the left (focused on hero clash on big shelves); summary, recording metadata & sources on the right.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type cytoscape from 'cytoscape';
import { buildWarningFindings, type WarningFinding } from '../findingsModel';
import { resolveActiveFinding, useHashFocusKeys } from '../focusFinding';
import type { Lang } from '../i18n';
import { localizeFoodTextForCountry } from '../i18n/look';
import { MAP_STRINGS, type MapStrings } from '../i18n/medicineMap';
import { buildElements, drawMap, type MapTheme } from '../mapCy';
import { focusForFinding, isCrowdedMap, type MapFocus } from '../mapFocus';
import { layoutMap, mergeSubgraph, NARROW_BELOW, sharedIngredients } from '../mapModel';
import type { FoodItem, MealItem, SubgraphData } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { MapDisclosures, MapPeacockPanel } from './MapPeacockPanel';
import { EMPTY_INSIGHTS, useWhyInsights, WhySummaryColumn } from './WhySummaryColumn';
import '../look/why.css';

export { EMPTY_INSIGHTS, WhySummaryColumn };

interface GraphExplorerProps {
  db: MedClashWorkerClient;
  brandKeys: string[];
  foodKeys: string[];
  mealKeys?: string[];
  aiMeals?: readonly MealItem[];
  foods?: readonly FoodItem[];
  selectedFindingId?: string | null;
  focusKeys?: readonly string[];
  lang?: Lang;
}

const EMPTY: SubgraphData = { nodes: [], edges: [] };
const NO_MEALS: string[] = [];
const NO_AI_MEALS: readonly MealItem[] = [];
const NO_FOODS: readonly FoodItem[] = [];

function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setWidth(Math.round(el.clientWidth));
    read();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(read);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [ref]);
  return width;
}

function useMapData(db: MedClashWorkerClient, brandKeys: string[], foodKeys: string[], mealKeys: string[]) {
  const dataRef = useRef<SubgraphData>(EMPTY);
  const [data, setData] = useState<SubgraphData>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState('');
  const load = useCallback(() => {
    void db.getCabinetSubgraph(brandKeys, foodKeys, mealKeys).then((initial) => {
      dataRef.current = initial;
      setData(initial);
      setNote('');
      setLoaded(true);
    });
  }, [db, brandKeys, foodKeys, mealKeys]);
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

function readDocTheme(): MapTheme {
  return typeof document !== 'undefined' && document.documentElement.dataset.resolvedTheme === 'dark' ? 'dark' : 'light';
}

function useResolvedDocTheme(): MapTheme {
  const [theme, setTheme] = useState<MapTheme>(readDocTheme);
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => setTheme(readDocTheme()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-resolved-theme'] });
    return () => obs.disconnect();
  }, []);
  return theme;
}

function useMapDrawing(
  canvas: RefObject<HTMLElement | null>,
  data: SubgraphData,
  width: number,
  s: MapStrings,
  focus: MapFocus | null,
  onOpen: (id: string) => void
) {
  const theme = useResolvedDocTheme();
  const shared = sharedIngredients(data);
  const key = shared.map((x) => `${x.id}=${x.medicines.length}`).join('|');
  useEffect(() => {
    const el = canvas.current;
    if (!el || width === 0 || data.nodes.length === 0) return;
    const found = sharedIngredients(data);
    const tags = new Map(found.map((x) => [x.id, s.sharedTag(x.medicines.length)]));
    const layout = layoutMap(data, width, tags, focus?.nodeIds);
    const elements = buildElements(data, layout, s, tags, new Set(found.map((x) => x.id)), focus, theme);
    let cy: cytoscape.Core | null = null;
    let stale = false;
    void drawMap(el, elements, layout, onOpen, theme).then((made) => {
      if (stale) made.destroy();
      else cy = made;
    });
    return () => {
      stale = true;
      cy?.destroy();
    };
  }, [canvas, data, width, s, focus, onOpen, key, theme]);
  return shared;
}

function localizeSubgraph(data: SubgraphData, lang: Lang, country: 'in' | 'us'): SubgraphData {
  if (country !== 'us') return data;
  return {
    ...data,
    nodes: data.nodes.map((n) =>
      n.label === 'Food' ? { ...n, name: localizeFoodTextForCountry(n.name, lang, country) } : n
    ),
  };
}

/** Draws a dish AI read next to the graph's own meals; its name already says "(AI)". */
export function withAiMeals(data: SubgraphData, meals: readonly MealItem[], foods: readonly FoodItem[]): SubgraphData {
  const out: SubgraphData = { nodes: [...data.nodes], edges: [...data.edges] };
  for (const meal of meals) {
    const id = `Meal:${meal.names.en}`;
    const targets = foods.filter((f) => meal.foodKeys.includes(f.key)).map((f) => `Food:${f.name}`);
    const drawn = targets.filter((t) => data.nodes.some((n) => n.id === t));
    if (drawn.length === 0) continue;
    out.nodes.push({ id, label: 'Meal', name: meal.names.en, props: {} });
    for (const target of drawn) out.edges.push({ id: `${id}-[HAS]->${target}`, source: id, target, rel: 'HAS', props: {} });
  }
  return out;
}

function useActiveWhyFinding(
  insights: ReturnType<typeof useWhyInsights>,
  selectedFindingId: string | null,
  focusKeys: readonly string[]
): WarningFinding | null {
  return useMemo(() => {
    const findings = buildWarningFindings(insights.clashes, insights.triple, insights.brain);
    return resolveActiveFinding(findings, selectedFindingId, focusKeys);
  }, [insights.clashes, insights.triple, insights.brain, selectedFindingId, focusKeys]);
}

export function GraphExplorer({
  db, brandKeys, foodKeys, mealKeys = NO_MEALS, aiMeals = NO_AI_MEALS, foods = NO_FOODS, selectedFindingId = null, focusKeys, lang = 'en',
}: GraphExplorerProps) {
  const s = MAP_STRINGS[lang];
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const width = useElementWidth(wrapRef);
  const [showAll, setShowAll] = useState(false);
  const { data: rawData, loaded, note, load, open } = useMapData(db, brandKeys, foodKeys, mealKeys);
  const data = useMemo(
    () => localizeSubgraph(withAiMeals(rawData, aiMeals, foods), lang, db.country),
    [rawData, aiMeals, foods, lang, db.country]
  );
  const insights = useWhyInsights(db, brandKeys, foodKeys, data, lang);
  const hashFocusKeys = useHashFocusKeys();
  const activeFinding = useActiveWhyFinding(insights, selectedFindingId, focusKeys ?? hashFocusKeys);
  const heroFocus = useMemo(
    () => (isCrowdedMap(data) ? focusForFinding(data, activeFinding, lang) : null),
    [data, activeFinding, lang]
  );
  const onOpen = useCallback((id: string) => void open(id, s), [open, s]);
  const shared = useMapDrawing(canvasRef, data, width, s, showAll ? null : heroFocus, onOpen);
  const has = data.nodes.length > 0;
  const canvasSlot = (
    <div className="why-canvas-wrap" ref={wrapRef}>
      {has ? <div ref={canvasRef} className="explorer-canvas" role="region" tabIndex={0} aria-label={s.canvasLabel} /> : <div className="why-empty-canvas">{loaded ? s.empty : s.loading}</div>}
    </div>
  );
  return (
    <div className="why-screen" data-testid="medicine-map" data-lang={lang}>
      <div className="why-grid">
        <MapPeacockPanel data={data} shared={shared} heroFocus={heroFocus} showAll={showAll} note={note} s={s} canvasSlot={canvasSlot} onReset={() => { setShowAll(false); load(); }} onToggleAll={() => setShowAll((v) => !v)} />
        <WhySummaryColumn shared={shared} insights={insights} activeFinding={activeFinding} s={s} lang={lang} />
      </div>
      {has && <MapDisclosures data={data} s={s} narrow={width > 0 && width < NARROW_BELOW} />}
    </div>
  );
}

export default GraphExplorer;
