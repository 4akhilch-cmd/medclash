// Opt-in AI second opinion, shown above the graph's clash cards and reconciled with them.
import { Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { LIMITS } from '../../api/_lib/schema';
import type { CabinetState } from '../hooks/useCabinetState';
import { useSecondOpinion } from '../hooks/useSecondOpinion';
import type { Lang } from '../i18n';
import { SECOND_OPINION_STRINGS, type SecondOpinionStrings } from '../i18n/secondOpinion';
import type { OpinionOutcome } from '../secondOpinionClient';
import '../styles/second-opinion.css';
import type { ClashItem } from '../types';
import { SecondOpinionResult } from './SecondOpinionResult';

interface SecondOpinionPanelProps {
  lang: Lang;
  cabinet: CabinetState;
  /** Incremented only by the 30s sample case tour to run the AI check with a 5s fallback to saved answers. */
  tourAskNonce?: number;
}

/** Finds the card by its clash id, or by position: cards are rendered in the order of the clash list. */
function findCard(clash: ClashItem, clashes: ClashItem[]): HTMLElement | null {
  const byId = document.querySelector<HTMLElement>(`[data-clash-id="${CSS.escape(clash.id)}"]`);
  const cards = document.querySelectorAll<HTMLElement>('.clashes-list .clash-card');
  return byId ?? cards[clashes.indexOf(clash)] ?? null;
}

function showCard(clash: ClashItem, clashes: ClashItem[]): void {
  const card = findCard(clash, clashes);
  if (!card) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.tabIndex = -1;
  card.focus({ preventScroll: true });
  card.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

function OutcomeLine({ outcome, s }: { outcome: OpinionOutcome; s: SecondOpinionStrings }) {
  if (outcome.kind === 'unavailable') {
    return (
      <p className="so-unavailable" data-testid="so-unavailable">
        {s.unavailable[outcome.code]}
      </p>
    );
  }
  const { model } = outcome.opinion;
  return (
    <p className={`so-source so-source-${outcome.kind}`} data-testid="so-source">
      {outcome.kind === 'live' ? s.live(model) : s.recorded(model, outcome.recordedAt)}
    </p>
  );
}

function StatusLine({ loading, outcome, s }: { loading: boolean; outcome: OpinionOutcome | null; s: SecondOpinionStrings }) {
  return (
    <div role="status">
      {loading && (
        <p className="so-loading" data-testid="so-loading">
          <span className="so-spinner" aria-hidden="true" />
          {s.loading}
        </p>
      )}
      {outcome && <OutcomeLine outcome={outcome} s={s} />}
    </div>
  );
}

/** Exactly what is sent (names only), and the same names keyed for matching the answer. */
function useCabinetNames(cabinet: CabinetState, lang: Lang) {
  const { country, selectedBrandsList: brands, selectedFoodsList: foods } = cabinet;
  return useMemo(
    () => ({
      request: { country, lang, brands: brands.map((b) => b.name), foods: foods.map((f) => f.name) },
      items: [
        ...brands.map((b) => ({ key: `b:${b.key}`, name: b.name })),
        ...foods.map((f) => ({ key: `f:${f.key}`, name: f.name })),
      ],
      tooMany: brands.length > LIMITS.brands || foods.length > LIMITS.foods,
    }),
    [country, lang, brands, foods]
  );
}

export function SecondOpinionPanel({ lang, cabinet, tourAskNonce = 0 }: SecondOpinionPanelProps) {
  const s = SECOND_OPINION_STRINGS[lang];
  const { clashes } = cabinet.checkResult;
  const { request, items, tooMany } = useCabinetNames(cabinet, lang);
  const { loading, outcome, ask } = useSecondOpinion(request);
  const lastNonceRef = useRef(0);
  useEffect(() => {
    if (tourAskNonce > 0 && tourAskNonce !== lastNonceRef.current && !tooMany && request.brands.length > 0 && items.length >= 2) {
      lastNonceRef.current = tourAskNonce;
      ask({ timeoutMs: 5000 });
    }
  }, [tourAskNonce, ask, tooMany, request.brands.length, items.length]);
  if (request.brands.length === 0 || items.length < 2) return null;
  const answered = outcome && outcome.kind !== 'unavailable' ? outcome : null;
  const onShowClash = (clash: ClashItem) => showCard(clash, clashes);
  return (
    <section className="so-panel" aria-labelledby="so-title" data-testid="second-opinion">
      <div className="so-head">
        <div>
          <h2 id="so-title">{s.heading}</h2>
          <p className="so-note">{tooMany ? s.tooMany(LIMITS.brands, LIMITS.foods) : s.sendNote}</p>
        </div>
        <button type="button" className="so-ask" onClick={() => ask()} disabled={loading || tooMany} data-testid="so-ask">
          <Sparkles size={15} aria-hidden="true" />
          {outcome ? s.askAgainBtn : s.askBtn}
        </button>
      </div>
      <StatusLine loading={loading} outcome={outcome} s={s} />
      {answered && (
        <SecondOpinionResult outcome={answered} items={items} clashes={clashes} s={s} lang={lang} onShowClash={onShowClash} />
      )}
    </section>
  );
}
