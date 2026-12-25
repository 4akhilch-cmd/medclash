// Left column of the Why screen: peacock Cytoscape panel, legend, focus bar, and sentence disclosures.
import type { ReactNode } from 'react';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { edgeSentence, type MapStrings } from '../i18n/medicineMap';
import { swatchFor } from '../mapCy';
import type { MapFocus } from '../mapFocus';
import type { SharedIngredient } from '../mapModel';
import type { SubgraphData } from '../types';
import { useDismissable } from '../useDismissable';

const REL_ORDER = ['CONTAINS', 'IN_CLASS', 'METABOLIZED_BY', 'INTERACTS_WITH', 'INHIBITS', 'INDUCES'];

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

export function MapDisclosures({ data, s, narrow }: { data: SubgraphData; s: MapStrings; narrow: boolean }) {
  const { isOpen: factsOpen, setContainer: setFactsContainer, summaryProps: factsSummary } =
    useDismissable<HTMLDetailsElement, HTMLElement>({ defaultOpen: narrow });
  const { isOpen: hoodOpen, setContainer: setHoodContainer, summaryProps: hoodSummary } =
    useDismissable<HTMLDetailsElement, HTMLElement>();
  const name = new Map(data.nodes.map((n) => [n.id, n.name]));
  const rank = (rel: string) => (REL_ORDER.includes(rel) ? REL_ORDER.indexOf(rel) : REL_ORDER.length);
  const edges = [...data.edges].sort((a, b) => rank(a.rel) - rank(b.rel));
  return (
    <div className="why-disclosures">
      <details ref={setFactsContainer} className="why-disclosure" open={factsOpen} data-testid="map-facts">
        <summary {...factsSummary}>{s.listTitle(edges.length)}</summary>
        {narrow && <p>{s.noLabelsNote}</p>}
        <ul>
          {edges.map((e) => (
            <li key={e.id}>{edgeSentence(s, e.rel, name.get(e.source) ?? e.source, name.get(e.target) ?? e.target)}</li>
          ))}
        </ul>
      </details>
      <details ref={setHoodContainer} className="why-disclosure explorer-hood" open={hoodOpen}>
        <summary {...hoodSummary}>{s.underHood}</summary>
        <p>{s.rawCounts(data.nodes.length, data.edges.length)}</p>
      </details>
    </div>
  );
}

export interface MapPanelProps {
  data: SubgraphData;
  shared: SharedIngredient[];
  heroFocus: MapFocus | null;
  showAll: boolean;
  note: string;
  s: MapStrings;
  canvasSlot: ReactNode;
  onReset: () => void;
  onToggleAll: () => void;
}

export function MapPeacockPanel({
  data, shared, heroFocus, showAll, note, s, canvasSlot, onReset, onToggleAll,
}: MapPanelProps) {
  const has = data.nodes.length > 0;
  return (
    <div className="why-peacock-panel">
      <div className="why-panel-bar">
        {has ? <MapLegend data={data} s={s} hasShared={shared.length > 0} /> : <span />}
        <button type="button" className="why-reset-btn" onClick={onReset}>
          <ArrowCounterClockwise size={18} weight="duotone" aria-hidden="true" />
          {s.reset}
        </button>
      </div>
      {shared.length > 0 && (
        <div className="why-shared-pill" role="note" data-testid="map-shared">
          {shared.map((x) => <p key={x.id}>{s.sharedBanner(x.ingredient, x.medicines)}</p>)}
        </div>
      )}
      {heroFocus && (
        <div className="why-focus-bar" data-testid="map-focus-bar">
          <span>{showAll ? s.showAllPaths : s.focusNote(heroFocus.title)}</span>
          <button type="button" className="why-focus-toggle" onClick={onToggleAll}>
            {showAll ? s.focusMainPath : s.showAllPaths}
          </button>
        </div>
      )}
      {canvasSlot}
      <p className="why-canvas-hint">{s.hint}</p>
      <div className="why-status-note" role="status" hidden={!note}>{note}</div>
    </div>
  );
}
