// Why screen: peacock Cytoscape graph on the left; AI + graph agreement, pharmacist note and label source on the right.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type cytoscape from 'cytoscape';
import {
  ArrowCounterClockwise,
  ArrowSquareOut,
  CheckCircle,
  Graph,
  SealWarning,
  Sparkle,
} from '@phosphor-icons/react';
import { localizeClash, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { localizeFoodTextForCountry } from '../i18n/look';
import { edgeSentence, MAP_STRINGS, type MapStrings } from '../i18n/medicineMap';
import { buildElements, drawMap, swatchFor } from '../mapCy';
import { layoutMap, mergeSubgraph, NARROW_BELOW, sharedIngredients, type SharedIngredient } from '../mapModel';
import { uncheckedPairs } from '../pairMatrix';
import { findRecording, RECORDINGS_URL } from '../secondOpinionClient';
import { reconcile, type Reconciliation } from '../secondOpinionReconcile';
import type { BrandSummary, ClashItem, FoodItem, MealItem, SubgraphData } from '../types';
import type { CheckCabinetResult, MedClashWorkerClient } from '../workerClient';
import { formatSourceTitle } from './ClashSources';
import '../look/why.css';

interface GraphExplorerProps {
  db: MedClashWorkerClient;
  brandKeys: string[];
  foodKeys: string[];
  mealKeys?: string[];
  /** Foods of the dishes AI read. They are not in the graph, so the map adds them itself. */
  aiMeals?: readonly MealItem[];
  foods?: readonly FoodItem[];
  lang?: Lang;
}

const EMPTY: SubgraphData = { nodes: [], edges: [] };
const REL_ORDER = ['CONTAINS', 'IN_CLASS', 'METABOLIZED_BY', 'INTERACTS_WITH', 'INHIBITS', 'INDUCES'];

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

function MapLegend({ data, s, hasShared }: { data: SubgraphData; s: MapStrings; hasShared: boolean }) {
  const labels = [...new Set(data.nodes.map((n) => n.label))];
  return (
    <ul className="why-legend" aria-label={s.legendLabel}>
      {labels.map((label) => (
        <li key={label} className="why-legend-item">
          <span className="why-legend-dot" style={{ backgroundColor: swatchFor(label).bg }} aria-hidden="true" />
          {s.types[label] ?? label}
        </li>
      ))}
      {hasShared && (
        <li className="why-legend-item">
          <span className="why-legend-dot why-legend-dot-shared" aria-hidden="true" />
          {s.sharedTag(2)}
        </li>
      )}
    </ul>
  );
}

function MapDisclosures({ data, s, narrow }: { data: SubgraphData; s: MapStrings; narrow: boolean }) {
  const name = new Map(data.nodes.map((n) => [n.id, n.name]));
  const rank = (rel: string) => (REL_ORDER.includes(rel) ? REL_ORDER.indexOf(rel) : REL_ORDER.length);
  const edges = [...data.edges].sort((a, b) => rank(a.rel) - rank(b.rel));
  return (
    <div className="why-disclosures">
      <details className="why-disclosure" open={narrow} data-testid="map-facts">
        <summary>{s.listTitle(edges.length)}</summary>
        {narrow && <p>{s.noLabelsNote}</p>}
        <ul>
          {edges.map((e) => (
            <li key={e.id}>{edgeSentence(s, e.rel, name.get(e.source) ?? e.source, name.get(e.target) ?? e.target)}</li>
          ))}
        </ul>
      </details>
      <details className="why-disclosure explorer-hood">
        <summary>{s.underHood}</summary>
        <p>{s.rawCounts(data.nodes.length, data.edges.length)}</p>
      </details>
    </div>
  );
}

interface WhyInsights {
  /** The cabinet this answer is for; null until the graph has answered. Waiting must never read as "no clash". */
  forKey: string | null;
  hasGroupRisk: boolean;
  clashes: ClashItem[];
  gapCount: number;
  reconciliation: Reconciliation | null;
}

const NO_MEALS: string[] = [];
export const EMPTY_INSIGHTS: WhyInsights = { forKey: null, hasGroupRisk: false, clashes: [], gapCount: 0, reconciliation: null };

function useWhyInsights(db: MedClashWorkerClient, brandKeys: string[], foodKeys: string[], data: SubgraphData) {
  const [insights, setInsights] = useState<WhyInsights>(EMPTY_INSIGHTS);

  const cabinetKey = [...brandKeys, '|', ...foodKeys].join(',');
  // Kept aside: a map that finishes drawing must not throw the running check away and start it again.
  const foodNamesRef = useRef<string[]>([]);
  useEffect(() => {
    foodNamesRef.current = data.nodes.filter((n) => n.label === 'Food').map((n) => n.name);
  }, [data.nodes]);

  useEffect(() => {
    if (brandKeys.length === 0) return;
    let cancelled = false;
    void Promise.all([db.checkCabinet(brandKeys, foodKeys), db.getBrandsByKeys(brandKeys)]).then(
      async ([check, brands]: [CheckCabinetResult, BrandSummary[]]) => {
        if (cancelled) return;
        const gaps = uncheckedPairs(brands, check.clashes, check.swapRefusal ?? null);
        const answered: WhyInsights = {
          forKey: cabinetKey,
          hasGroupRisk: Boolean(check.triple || check.brain),
          clashes: check.clashes,
          gapCount: gaps.length,
          reconciliation: null,
        };
        setInsights((prev) => (prev.forKey === cabinetKey ? prev : answered));
        const foodNames = foodNamesRef.current;
        let rec: Reconciliation | null = null;
        try {
          const res = await fetch(RECORDINGS_URL);
          if (res.ok) {
            const hit = findRecording(await res.json(), {
              country: db.country,
              brands: brands.map((b) => b.name),
              foods: foodNames,
            });
            if (hit && hit.kind === 'recorded') {
              const items = [
                ...brands.map((b) => ({ key: `b:${b.key}`, name: b.name })),
                ...foodKeys.map((k, i) => ({ key: `f:${k}`, name: foodNames[i] ?? k })),
              ];
              rec = reconcile(hit.opinion.concerns, check.clashes, items);
            }
          }
        } catch {
          // Offline or no local recording; fall back cleanly to graph findings.
        }
        if (!cancelled) {
          setInsights({ ...answered, reconciliation: rec });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [db, brandKeys, foodKeys, cabinetKey]);

  return insights.forKey === cabinetKey ? insights : EMPTY_INSIGHTS;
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

function useMapDrawing(
  canvas: RefObject<HTMLElement | null>,
  data: SubgraphData,
  width: number,
  s: MapStrings,
  onOpen: (id: string) => void
) {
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
  }, [canvas, data, width, s, onOpen, key]);
  return shared;
}

export function WhySummaryColumn({
  shared,
  insights,
  s,
  lang,
}: {
  shared: SharedIngredient[];
  insights: WhyInsights;
  s: MapStrings;
  lang: Lang;
}) {
  const cardStrings = CLASH_CARD_STRINGS[lang];
  const heading = shared.length > 0
    ? s.twoMedOneIng(shared[0]!.medicines.length)
    : insights.clashes.length > 0 || insights.hasGroupRisk
      ? s.whyClashHead
      : s.title;

  const sources = useMemo(() => {
    const urls = insights.clashes.map((c) => c.source).filter((u) => /^https?:\/\//i.test(u) && URL.canParse(u));
    return [...new Set(urls)];
  }, [insights.clashes]);

  const rows = useMemo(() => {
    if (insights.reconciliation && insights.reconciliation.findings.length > 0) {
      return insights.reconciliation.findings.slice(0, 3).map((f) => {
        const lead = f.clashes[0];
        const desc = lead ? localizeClash(lead, lang).title : f.concerns[0]?.reason ?? f.items.join(' + ');
        const title =
          f.state === 'confirmed'
            ? s.aiAndGraphAgree
            : f.state === 'graph_only'
              ? s.graphProved
              : s.aiOnlyFlag;
        return { id: f.id, kind: f.state, title, desc };
      });
    }
    return insights.clashes.slice(0, 3).map((c) => ({
      id: c.id,
      kind: 'graph_only' as const,
      title: s.graphProved,
      desc: localizeClash(c, lang).title,
    }));
  }, [insights, lang, s]);

  if (insights.forKey === null) {
    return (
      <section className="why-copy" aria-busy="true">
        <h2 className="why-heading">{heading}</h2>
        <p className="why-intro" role="status">{s.loading}</p>
      </section>
    );
  }

  return (
    <section className="why-copy">
      <h2 className="why-heading">{heading}</h2>
      <p className="why-intro">{s.whyIntro}</p>

      <ul className="why-op-list">
        {rows.length === 0 ? (
          <li className="why-op-row">
            <Graph size={28} weight="duotone" className="why-op-icon why-op-icon-graph" aria-hidden="true" />
            <div>
              <strong className="why-op-title">{insights.hasGroupRisk ? s.graphProved : s.noClashRight}</strong>
              <p className="why-op-desc">{insights.hasGroupRisk ? s.whyClashHead : s.noClashRightBody}</p>
            </div>
          </li>
        ) : (
          rows.map((r) => (
            <li key={r.id} className="why-op-row">
              {r.kind === 'confirmed' ? (
                <CheckCircle size={28} weight="duotone" className="why-op-icon why-op-icon-ok" aria-hidden="true" />
              ) : r.kind === 'ai_only' ? (
                <Sparkle size={28} weight="duotone" className="why-op-icon why-op-icon-warn" aria-hidden="true" />
              ) : (
                <Graph size={28} weight="duotone" className="why-op-icon why-op-icon-graph" aria-hidden="true" />
              )}
              <div>
                <strong className="why-op-title">{r.title}</strong>
                <p className="why-op-desc">{r.desc}</p>
              </div>
            </li>
          ))
        )}

        <li className="why-op-row">
          <SealWarning size={28} weight="duotone" className="why-op-icon why-op-icon-warn" aria-hidden="true" />
          <div>
            <strong className="why-op-title">{s.needsPharmacistTitle}</strong>
            <p className="why-op-desc">{s.needsPharmacistBody(insights.gapCount)}</p>
          </div>
        </li>
      </ul>

      {sources.length > 0 && (
        <div className="why-source-row">
          {sources.slice(0, 2).map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="why-source-btn"
            >
              <span>{s.seeSourceBtn(formatSourceTitle(url, cardStrings.sourceTitles))}</span>
              <ArrowSquareOut size={18} weight="duotone" aria-hidden="true" />
            </a>
          ))}
        </div>
      )}
    </section>
  );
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

const NO_AI_MEALS: readonly MealItem[] = [];
const NO_FOODS: readonly FoodItem[] = [];

export function GraphExplorer({
  db,
  brandKeys,
  foodKeys,
  mealKeys = NO_MEALS,
  aiMeals = NO_AI_MEALS,
  foods = NO_FOODS,
  lang = 'en',
}: GraphExplorerProps) {
  const s = MAP_STRINGS[lang];
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const width = useElementWidth(wrapRef);
  const { data: rawData, loaded, note, load, open } = useMapData(db, brandKeys, foodKeys, mealKeys);
  const data = useMemo(
    () => localizeSubgraph(withAiMeals(rawData, aiMeals, foods), lang, db.country),
    [rawData, aiMeals, foods, lang, db.country]
  );
  const insights = useWhyInsights(db, brandKeys, foodKeys, data);
  const onOpen = useCallback((id: string) => void open(id, s), [open, s]);
  const shared = useMapDrawing(canvasRef, data, width, s, onOpen);
  const has = data.nodes.length > 0;

  return (
    <div className="why-screen" data-testid="medicine-map" data-lang={lang}>
      <div className="why-grid">
        <div className="why-peacock-panel">
          <div className="why-panel-bar">
            {has ? <MapLegend data={data} s={s} hasShared={shared.length > 0} /> : <span />}
            <button type="button" className="why-reset-btn" onClick={load}>
              <ArrowCounterClockwise size={18} weight="duotone" aria-hidden="true" />
              {s.reset}
            </button>
          </div>

          {shared.length > 0 && (
            <div className="why-shared-pill" role="note" data-testid="map-shared">
              {shared.map((x) => (
                <p key={x.id}>{s.sharedBanner(x.ingredient, x.medicines)}</p>
              ))}
            </div>
          )}

          <div className="why-canvas-wrap" ref={wrapRef}>
            {has ? (
              <div
                ref={canvasRef}
                className="explorer-canvas"
                role="region"
                tabIndex={0}
                aria-label={s.canvasLabel}
              />
            ) : (
              <div className="why-empty-canvas">{loaded ? s.empty : s.loading}</div>
            )}
          </div>

          <p className="why-canvas-hint">{s.hint}</p>

          <div className="why-status-note" role="status" hidden={!note}>
            {note}
          </div>
        </div>

        <WhySummaryColumn shared={shared} insights={insights} s={s} lang={lang} />
      </div>

      {has && <MapDisclosures data={data} s={s} narrow={width > 0 && width < NARROW_BELOW} />}
    </div>
  );
}

export default GraphExplorer;
