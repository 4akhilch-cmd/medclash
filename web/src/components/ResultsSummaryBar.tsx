// Metric badges (major / moderate / swaps), the "Why a graph?" toggle and the query timing.
import { Activity, Sparkles } from 'lucide-react';
import type { UiStrings } from '../i18n';

interface ResultsSummaryBarProps {
  t: UiStrings;
  majorCount: number;
  moderateCount: number;
  swapCount: number;
  elapsedMs: number;
  hasCabinet: boolean;
  showWhyGraph: boolean;
  onToggleWhyGraph: (open: boolean) => void;
}

function metricClass(count: number, activeClass: string): string {
  return `metric-badge ${count > 0 ? activeClass : 'metric-neutral'}`;
}

export function ResultsSummaryBar(p: ResultsSummaryBarProps) {
  const { t } = p;
  return (
    <div className="results-summary-bar">
      <div className="summary-metrics">
        <div className={metricClass(p.majorCount, 'metric-major')}>
          <strong>{p.majorCount}</strong> {t.metricMajor}
        </div>
        <div className={metricClass(p.moderateCount, 'metric-moderate')}>
          <strong>{p.moderateCount}</strong> {t.metricModerate}
        </div>
        <div className={metricClass(p.swapCount, 'metric-swap')}>
          <strong>{p.swapCount}</strong> {t.metricSwaps}
        </div>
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
              <Sparkles size={13} aria-hidden="true" />
              <span>{t.whyAGraph}</span>
            </summary>
          </details>
        )}
        <span className="query-timing">
          <Activity size={13} aria-hidden="true" />
          {t.checkedIn(p.elapsedMs)}
        </span>
      </div>
    </div>
  );
}
