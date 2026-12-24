// Metric badges (major / moderate / swaps), the "Why a graph?" toggle and the query timing.
import { Sparkle } from '@phosphor-icons/react';
import type { Lang, UiStrings } from '../i18n';
import { BOOT_PROGRESS_STRINGS } from '../i18n/bootProgress';

interface ResultsSummaryBarProps {
  t: UiStrings;
  lang: Lang;
  booting?: boolean;
  checking?: boolean;
  majorCount: number;
  moderateCount: number;
  swapCount: number;
  elapsedMs: number;
  hasCabinet: boolean;
  showWhyGraph: boolean;
  onToggleWhyGraph: (open: boolean) => void;
}

function Metric({ count, label, tone }: { count: number; label: (n: number) => string; tone: string }) {
  if (count === 0) return null;
  return (
    <span className={`mc-metric-badge ${tone}`}>
      <strong>{count}</strong> {label(count)}
    </span>
  );
}

export function ResultsSummaryBar(p: ResultsSummaryBarProps) {
  const { t, lang } = p;
  if (p.booting || p.checking) {
    return (
      <div className="mc-summary-bar" data-testid={p.booting ? 'summary-booting' : 'summary-checking'}>
        <span className="summary-boot-pill" role="status">
          <span className="boot-spinner" aria-hidden="true" />
          {BOOT_PROGRESS_STRINGS[lang].summaryChecking}
        </span>
      </div>
    );
  }
  return (
    <div className="mc-summary-bar">
      <div className="summary-metrics">
        <Metric count={p.majorCount} label={t.metricMajor} tone="metric-major" />
        <Metric count={p.moderateCount} label={t.metricModerate} tone="metric-moderate" />
        <Metric count={p.swapCount} label={t.metricSwaps} tone="metric-swap" />
      </div>
      <div className="summary-right-controls">
        {p.hasCabinet && (
          <details
            className="why-graph-details"
            open={p.showWhyGraph}
            onToggle={(e) => p.onToggleWhyGraph(e.currentTarget.open)}
          >
            <summary
              className={`why-graph-toggle-btn ${p.showWhyGraph ? 'is-active' : ''}`}
              data-testid="why-graph-toggle"
            >
              <Sparkle size={15} weight="duotone" aria-hidden="true" />
              <span>{t.whyAGraph}</span>
            </summary>
          </details>
        )}
        {p.hasCabinet && <span className="query-timing">{t.checkedIn(p.elapsedMs)}</span>}
      </div>
    </div>
  );
}
