// Right column of the Why tab: AI + graph agreement (with recording model & date), zero-gap-safe pharmacist note, and labelled source links.
import { useMemo } from 'react';
import { ArrowSquareOut, CheckCircle, Graph, SealWarning, Sparkle } from '@phosphor-icons/react';
import type { WarningFinding } from '../findingsModel';
import { buildWhySources, EMPTY_INSIGHTS, useWhyInsights, type WhyInsights, type WhySourceLink } from '../hooks/useWhyInsights';
import { localizeClash, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { LOOK_STRINGS } from '../i18n/look';
import type { MapStrings } from '../i18n/medicineMap';
import type { SharedIngredient } from '../mapModel';

export { buildWhySources, EMPTY_INSIGHTS, useWhyInsights, type WhyInsights };

interface WhyOpRow {
  id: string;
  kind: 'confirmed' | 'ai_only' | 'graph_only';
  title: string;
  desc: string;
  meta: string | null;
}

function leadClashIds(activeFinding: WarningFinding | null | undefined): Set<string> | null {
  if (!activeFinding || activeFinding.kind !== 'clash') return null;
  return new Set([activeFinding.group.lead.id, ...activeFinding.group.others.map((c) => c.id)]);
}

function orderWithActive<T>(items: readonly T[], matches: (item: T) => boolean): T[] {
  const idx = items.findIndex(matches);
  if (idx <= 0) return [...items];
  return [items[idx]!, ...items.slice(0, idx), ...items.slice(idx + 1)];
}

function buildOpinionRows(
  insights: WhyInsights,
  s: MapStrings,
  lang: Lang,
  activeFinding?: WarningFinding | null
): WhyOpRow[] {
  const isLive = Boolean(insights.liveModel);
  const metaText = insights.liveModel
    ? s.liveMeta(insights.liveModel)
    : insights.recordedMeta
      ? s.recordedMeta(insights.recordedMeta.model, insights.recordedMeta.recordedAt)
      : null;
  if (insights.reconciliation && insights.reconciliation.findings.length > 0) {
    const activeIds = leadClashIds(activeFinding);
    const findings = activeIds
      ? orderWithActive(insights.reconciliation.findings, (f) => f.clashes.some((c) => activeIds.has(c.id)))
      : insights.reconciliation.findings;
    return findings.slice(0, 3).map((f) => {
      const lead = f.clashes[0];
      const desc = lead ? localizeClash(lead, lang).title : f.concerns[0]?.reason ?? f.items.join(' + ');
      const confirmedTitle = isLive ? s.liveAndGraphAgree : s.aiAndGraphAgree;
      const title =
        f.state === 'confirmed' ? confirmedTitle : f.state === 'graph_only' ? s.graphProved : s.aiOnlyFlag;
      return { id: f.id, kind: f.state, title, desc, meta: f.state === 'graph_only' ? null : metaText };
    });
  }
  const leadId = activeFinding?.kind === 'clash' ? activeFinding.group.lead.id : null;
  const clashes = leadId ? orderWithActive(insights.clashes, (c) => c.id === leadId) : insights.clashes;
  return clashes.slice(0, 3).map((c) => ({
    id: c.id,
    kind: 'graph_only',
    title: s.graphProved,
    desc: localizeClash(c, lang).title,
    meta: null,
  }));
}

function RowIcon({ kind }: { kind: WhyOpRow['kind'] }) {
  if (kind === 'confirmed') return <CheckCircle size={28} weight="duotone" className="why-op-icon why-op-icon-ok" aria-hidden="true" />;
  if (kind === 'ai_only') return <Sparkle size={28} weight="duotone" className="why-op-icon why-op-icon-warn" aria-hidden="true" />;
  return <Graph size={28} weight="duotone" className="why-op-icon why-op-icon-graph" aria-hidden="true" />;
}

function WhySourceButtons({ sources }: { sources: readonly WhySourceLink[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="why-source-row">
      {sources.slice(0, 2).map((src) => (
        <a key={src.url} href={src.url} target="_blank" rel="noopener noreferrer" className="why-source-btn">
          <span>{src.label}</span>
          <ArrowSquareOut size={18} weight="duotone" aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

function WhyOpinionRows({ rows, insights, s }: { rows: readonly WhyOpRow[]; insights: WhyInsights; s: MapStrings }) {
  return (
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
            <RowIcon kind={r.kind} />
            <div>
              <div className="why-op-head">
                <strong className="why-op-title">{r.title}</strong>
                {r.meta && <span className="why-op-meta" data-testid="why-recorded-meta">{r.meta}</span>}
              </div>
              <p className="why-op-desc">{r.desc}</p>
            </div>
          </li>
        ))
      )}

      {insights.gapCount > 0 && (
        <li className="why-op-row">
          <SealWarning size={28} weight="duotone" className="why-op-icon why-op-icon-warn" aria-hidden="true" />
          <div>
            <strong className="why-op-title">{s.needsPharmacistTitle}</strong>
            <p className="why-op-desc">{s.needsPharmacistBody(insights.gapCount)}</p>
          </div>
        </li>
      )}
    </ul>
  );
}

function WhyRecordedAction({ insights, s, lang }: { insights: WhyInsights; s: MapStrings; lang: Lang }) {
  const hasRecorded = Boolean(insights.recordedMeta);
  const canAskLive = !insights.liveModel && (hasRecorded || Boolean(insights.runLive && insights.clashes.length > 0));
  if (!canAskLive) return null;
  const loading = insights.liveStatus === 'loading';
  const idleLabel = hasRecorded ? s.runLiveBtn : LOOK_STRINGS[lang].askAiCheck;
  const unavailableText = hasRecorded ? s.liveUnavailable : s.liveUnavailableNoRec;
  return (
    <div className="why-live-bar">
      <button
        type="button"
        className="why-run-live-btn"
        data-testid="why-run-live-btn"
        disabled={loading}
        onClick={() => insights.runLive?.()}
      >
        <Sparkle size={16} weight="duotone" aria-hidden="true" />
        <span>{loading ? s.runningLive : idleLabel}</span>
      </button>
      {insights.liveStatus === 'unavailable' && (
        <span className="why-live-status" role="status" data-testid="why-live-status">
          {unavailableText}
        </span>
      )}
    </div>
  );
}

function summaryHeading(shared: SharedIngredient[], insights: WhyInsights, s: MapStrings): string {
  if (shared.length > 0) return s.twoMedOneIng(shared[0]!.medicines.length);
  return insights.clashes.length > 0 || insights.hasGroupRisk ? s.whyClashHead : s.title;
}

export function WhySummaryColumn({
  shared, insights, activeFinding = null, s, lang,
}: {
  shared: SharedIngredient[];
  insights: WhyInsights;
  activeFinding?: WarningFinding | null;
  s: MapStrings;
  lang: Lang;
}) {
  const cardStrings = CLASH_CARD_STRINGS[lang];
  const heading = summaryHeading(shared, insights, s);
  const sources = useMemo(() => {
    const activeIds = leadClashIds(activeFinding);
    const ordered = activeIds ? orderWithActive(insights.clashes, (c) => activeIds.has(c.id)) : insights.clashes;
    return buildWhySources(ordered, s, cardStrings.sourceTitles);
  }, [insights.clashes, activeFinding, s, cardStrings.sourceTitles]);
  const rows = useMemo(() => buildOpinionRows(insights, s, lang, activeFinding), [insights, lang, s, activeFinding]);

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
      <WhyOpinionRows rows={rows} insights={insights} s={s} />
      <WhyRecordedAction insights={insights} s={s} lang={lang} />
      <WhySourceButtons sources={sources} />
    </section>
  );
}
