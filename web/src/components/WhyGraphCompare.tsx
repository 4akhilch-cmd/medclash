import { CheckCircle, GitBranch, Sparkle, Table, XCircle } from '@phosphor-icons/react';
import { formatPathText } from '../doctorSheet';
import { clashTypeLabel, localizeClash, type Lang } from '../i18n';
import type { ClashItem, SaferSwapItem } from '../types';
import { useDismissable } from '../useDismissable';
import '../look/why.css';

interface WhyGraphCompareProps {
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  elapsedMs: number;
  lang: Lang;
  onClose?: () => void;
}

const FLAT_TABLE_MISS_REASONS: Record<string, string> = {
  duplicate_ingredient:
    'Brand-alias blind: flat pairwise drug tables do not unpack brand names into shared active ingredients or sum daily mg.',
  same_class:
    'Requires a 4-hop Brand to Ingredient to DrugClass traversal across two different generics.',
  enzyme_clash:
    'Requires a 3–4 hop CYP enzyme substrate vs inhibitor/inducer path across drugs and foods.',
  blocked_escape:
    'Multi-drug clearance trap: requires checking all CYP enzymes across the entire cabinet simultaneously.',
  food_interaction:
    'Flat drug-drug tables omit diet items (leafy greens, dairy, caffeine, grapefruit).',
  spacing:
    'Flat clash tables do not model SPACE_APART hour gaps between doses and meals.',
};

/**
 * Live side-by-side comparison of the current cabinet:
 * Flat Pairwise Drug-Drug Table (1-hop direct pairs only) vs. Relate Multi-Hop Graph.
 */
export function WhyGraphCompare({ clashes, swaps, elapsedMs, lang, onClose }: WhyGraphCompareProps) {
  const { setContainer } = useDismissable<HTMLElement>({
    open: Boolean(onClose),
    onOpenChange: (next) => {
      if (!next) onClose?.();
    },
    triggerSelector: '[data-testid="why-graph-toggle"]',
  });
  const caughtByFlat = clashes.filter((c) => c.type === 'direct_interaction');
  const missedByFlat = clashes.filter((c) => c.type !== 'direct_interaction');
  const totalGraphFindings = clashes.length + swaps.length;
  const flatCaughtCount = caughtByFlat.length;
  const flatMissedCount = missedByFlat.length + swaps.length;

  return (
    <section
      ref={setContainer}
      className="why-graph-panel"
      aria-label="Why a graph? Live comparison of flat pairwise table versus Relate multi-hop graph"
      data-testid="why-graph-panel"
    >
      <div className="why-graph-banner">
        <div>
          <h2 className="why-graph-title">
            <GitBranch size={24} weight="duotone" aria-hidden="true" />
            Why a graph? Live comparison on this cabinet
          </h2>
          <p className="why-graph-sub">
            Same medicines evaluated live: a flat 1-hop pairwise drug table catches{' '}
            <strong>{flatCaughtCount}</strong> of <strong>{totalGraphFindings}</strong> graph findings
            and misses <strong>{flatMissedCount}</strong> multi-hop paths and verified swaps.
          </p>
        </div>
        <div className="why-graph-score-pills">
          <span className="wg-pill wg-pill-flat">
            Flat table: {flatCaughtCount} of {clashes.length} clashes · 0 swaps
          </span>
          <span className="wg-pill wg-pill-relate">
            Relate graph: {clashes.length} of {clashes.length} clashes · {swaps.length} swaps ({elapsedMs} ms)
          </span>
        </div>
      </div>

      <div className="why-graph-grid">
        <div className="why-graph-col why-graph-col-flat">
          <div className="why-graph-col-head">
            <Table size={20} weight="duotone" aria-hidden="true" />
            <h3>Flat pairwise drug table (1-hop only)</h3>
          </div>

          {clashes.length === 0 && swaps.length === 0 ? (
            <p className="why-graph-empty">No clashes in this cabinet to compare.</p>
          ) : (
            <ul className="why-graph-list">
              {caughtByFlat.map((c) => {
                const loc = localizeClash(c, lang);
                return (
                  <li key={c.id} className="wg-item wg-item-caught">
                    <div className="wg-item-head">
                      <CheckCircle size={18} weight="duotone" aria-hidden="true" />
                      <span className="wg-tag wg-tag-ok">Caught (1-hop pair)</span>
                      <strong>{loc.title}</strong>
                    </div>
                  </li>
                );
              })}

              {missedByFlat.map((c) => {
                const loc = localizeClash(c, lang);
                return (
                  <li key={c.id} className="wg-item wg-item-missed">
                    <div className="wg-item-head">
                      <XCircle size={18} weight="duotone" aria-hidden="true" />
                      <span className="wg-tag wg-tag-miss">Missed by flat table</span>
                      <strong>{loc.title}</strong>
                    </div>
                    <p className="wg-miss-reason">
                      {FLAT_TABLE_MISS_REASONS[c.type] ??
                        'Requires multi-hop graph traversal beyond pairwise drug lookup.'}
                    </p>
                  </li>
                );
              })}

              {swaps.length > 0 && (
                <li className="wg-item wg-item-missed">
                  <div className="wg-item-head">
                    <XCircle size={18} weight="duotone" aria-hidden="true" />
                    <span className="wg-tag wg-tag-miss">Missed by flat table</span>
                    <strong>
                      {swaps.length} graph-checked swap idea{swaps.length === 1 ? '' : 's'}
                    </strong>
                  </div>
                  <p className="wg-miss-reason">
                    Flat pairwise tables cannot prove an alternative has zero clash paths against
                    every remaining drug and food in the cabinet.
                  </p>
                </li>
              )}
            </ul>
          )}
        </div>

        <div className="why-graph-col why-graph-col-relate">
          <div className="why-graph-col-head">
            <GitBranch size={20} weight="duotone" aria-hidden="true" />
            <h3>Multi-hop medicine graph (2–4 hops)</h3>
          </div>

          {clashes.length === 0 && swaps.length === 0 ? (
            <p className="why-graph-empty">No clashes found in our data.</p>
          ) : (
            <ul className="why-graph-list">
              {clashes.map((c) => {
                const loc = localizeClash(c, lang);
                const hops = Math.max(1, Math.floor(c.path.length / 2));
                return (
                  <li key={c.id} className="wg-item wg-item-proved">
                    <div className="wg-item-head">
                      <CheckCircle size={18} weight="duotone" aria-hidden="true" />
                      <span className="wg-tag wg-tag-relate">
                        {hops}-hop · {clashTypeLabel(c, lang)}
                      </span>
                      <strong>{loc.title}</strong>
                    </div>
                    <div className="wg-path-line">
                      <code>{formatPathText(c.path)}</code>
                    </div>
                  </li>
                );
              })}

              {swaps.map((s) => (
                <li key={`${s.forBrandKey}-${s.swapBrandKey}`} className="wg-item wg-item-swap">
                  <div className="wg-item-head">
                    <Sparkle size={18} weight="duotone" aria-hidden="true" />
                    <span className="wg-tag wg-tag-swap">Graph-checked swap</span>
                    <strong>
                      {s.forBrand} to {s.swapBrand} ({s.ingredient})
                    </strong>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
