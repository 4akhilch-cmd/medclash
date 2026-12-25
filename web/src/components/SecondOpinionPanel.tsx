// Opt-in AI second opinion panel: shares state with the Hero "Ask AI to check" button, shows proved/unverified/missed.
import { Sparkle } from '@phosphor-icons/react';
import { LIMITS } from '../../api/_lib/schema';
import type { CabinetState } from '../hooks/useCabinetState';
import type { SecondOpinionState } from '../hooks/useSecondOpinion';
import type { Lang } from '../i18n';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { SECOND_OPINION_STRINGS, type SecondOpinionStrings } from '../i18n/secondOpinion';
import type { OpinionOutcome } from '../secondOpinionClient';
import type { CabinetItem } from '../secondOpinionNames';
import type { BrandSummary, ClashItem } from '../types';
import { SecondOpinionResult } from './SecondOpinionResult';

interface SecondOpinionPanelProps {
  lang: Lang;
  cabinet: CabinetState;
  opinion: SecondOpinionState;
  items: CabinetItem[];
  tooMany: boolean;
  liveAiBrands?: readonly BrandSummary[];
  /** When the Hero already shows the primary Ask AI button while idle, omit the duplicate button here until answered. */
  heroHasAskButton?: boolean;
}

function findCard(clash: ClashItem, clashes: ClashItem[]): HTMLElement | null {
  const byId = document.querySelector<HTMLElement>(`.clashes-list [data-clash-id="${CSS.escape(clash.id)}"]`);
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

function StatusLine({
  loading,
  outcome,
  s,
}: {
  loading: boolean;
  outcome: OpinionOutcome | null;
  s: SecondOpinionStrings;
}) {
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

export function SecondOpinionPanel({
  lang,
  cabinet,
  opinion,
  items,
  tooMany,
  liveAiBrands = [],
  heroHasAskButton = false,
}: SecondOpinionPanelProps) {
  const s = SECOND_OPINION_STRINGS[lang];
  const fs = FORMULARY_STRINGS[lang];
  const { clashes } = cabinet.checkResult;
  const { loading, outcome, ask } = opinion;

  if (cabinet.selectedBrandsList.length === 0 || items.length < 2) return null;
  const answered = outcome && outcome.kind !== 'unavailable' ? outcome : null;
  const hasLiveAi = liveAiBrands.length > 0;
  const showPanelButton = !heroHasAskButton || Boolean(outcome) || loading || hasLiveAi;

  // Before anyone asks there is nothing to show: one privacy line for the "Ask AI" button at the top.
  if (!showPanelButton && !tooMany) {
    return (
      <p className="so-note so-idle" data-testid="second-opinion">
        <strong>{s.heading}.</strong> {s.sendNote}
      </p>
    );
  }

  const liveNames = liveAiBrands.map((b) => b.name);
  const liveUnmapped = [...new Set(liveAiBrands.flatMap((b) => b.liveUnmapped ?? []))];

  return (
    <section className="so-panel" aria-labelledby="so-title" data-testid="second-opinion">
      <div className="so-head">
        <div>
          <h2 id="so-title">{s.heading}</h2>
          <p className="so-note">{tooMany ? s.tooMany(LIMITS.brands, LIMITS.foods) : s.sendNote}</p>
        </div>
        {showPanelButton && (
          <button
            type="button"
            className="so-ask"
            onClick={() => ask()}
            disabled={loading || tooMany}
            data-testid="so-ask"
          >
            <Sparkle size={17} weight="duotone" aria-hidden="true" />
            {outcome ? s.askAgainBtn : s.askBtn}
          </button>
        )}
      </div>
      {hasLiveAi && (
        <p className="live-ai-banner" data-testid="live-ai-fallback-banner">
          {fs.aiFallbackBanner(liveNames.join(', '), liveUnmapped.join(', '))}
        </p>
      )}
      <StatusLine loading={loading} outcome={outcome} s={s} />
      {answered && (
        <SecondOpinionResult
          outcome={answered}
          items={items}
          clashes={clashes}
          s={s}
          lang={lang}
          liveAiNames={liveNames}
          onShowClash={(clash) => showCard(clash, clashes)}
        />
      )}
    </section>
  );
}
