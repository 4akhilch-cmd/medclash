import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Clock,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  GitBranch,
} from 'lucide-react';
import { STRINGS, localizeClash, type Lang } from '../i18n';
import type { ClashItem } from '../types';
import { PathDiagram } from './PathDiagram';

interface ClashCardProps {
  clash: ClashItem;
  lang?: Lang;
  id?: string;
  showPlayButton?: boolean;
}

export function ClashCard({
  clash,
  lang = 'en',
  id,
  showPlayButton = true,
}: ClashCardProps) {
  const [copied, setCopied] = useState(false);

  const t = STRINGS[lang];
  const loc = localizeClash(clash, lang);
  const isMajor = clash.severity === 'major';
  const isUrl = /^https?:\/\//i.test(clash.source);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        `${clash.cypher}\n\n// Params:\n// ${JSON.stringify(clash.params)}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <article
      id={id}
      className={`clash-card ${isMajor ? 'clash-major' : 'clash-moderate'}`}
      aria-label={`${clash.severity} clash: ${clash.title}`}
    >
      <div className="clash-card-header">
        <div className="clash-badges">
          <span className={`severity-pill ${isMajor ? 'pill-major' : 'pill-moderate'}`}>
            {isMajor ? <AlertOctagon size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}
            {isMajor ? t.majorClashBadge : t.moderateClashBadge}
          </span>
          <span className="type-pill">
            <GitBranch size={13} aria-hidden="true" />
            {t.clashTypes[clash.type]}
          </span>
          {typeof clash.spacingHours === 'number' && clash.spacingHours > 0 && (
            <span className="spacing-pill" data-testid="clash-spacing-pill">
              <Clock size={12} aria-hidden="true" />
              {t.spacingBadge(clash.spacingHours)}
            </span>
          )}
        </div>
        <div className="clash-header-right">
          {clash.telemetry && (
            <details className="engine-pill-details">
              <summary
                className="engine-pill-btn"
                data-testid="under-the-hood-pill"
                title="Relate v1.6.0 wire envelope timings & query planner operators"
              >
                <Cpu size={12} aria-hidden="true" />
                <span>
                  {clash.telemetry.elapsedMs.toFixed(1)} ms
                  {clash.telemetry.operators[0] ? ` · ${clash.telemetry.operators[0]}` : ''}
                </span>
              </summary>
              <div className="engine-telemetry-drawer" data-testid="under-the-hood-drawer">
                <div className="engine-metrics-row">
                  <span><strong>Elapsed:</strong> {clash.telemetry.elapsedMs.toFixed(2)} ms</span>
                  <span><strong>Parse:</strong> {clash.telemetry.parseMs.toFixed(2)} ms</span>
                  <span><strong>Plan:</strong> {clash.telemetry.planMs.toFixed(2)} ms</span>
                  <span><strong>Execute:</strong> {clash.telemetry.executeMs.toFixed(2)} ms</span>
                </div>
                {clash.telemetry.operators.length > 0 && (
                  <div className="engine-ops-row">
                    <strong>Relate plan:</strong>{' '}
                    <code>{clash.telemetry.operators.join(' → ')}</code>
                  </div>
                )}
              </div>
            </details>
          )}
          <span className="hop-count">
            {t.hopPath(Math.floor(clash.path.length / 2))}
          </span>
        </div>
      </div>

      <h3 className="clash-title">{loc.title}</h3>
      <p className="clash-summary">{loc.summary}</p>
      <p className="clash-detail">{loc.detail}</p>

      {clash.spacingAdvice && clash.type !== 'spacing' && (
        <div className="clash-spacing-callout" data-testid="clash-spacing-advice">
          <Clock size={14} aria-hidden="true" />
          <span>{clash.spacingAdvice}</span>
        </div>
      )}

      <PathDiagram
        path={clash.path}
        severity={clash.severity}
        showPlayButton={showPlayButton}
        lang={lang}
      />

      <div className="clash-footer">
        <div className="source-meta">
          <span className="source-label">{t.sourceLabel}</span>
          {isUrl ? (
            <a
              href={clash.source}
              target="_blank"
              rel="noopener noreferrer"
              className="source-link"
            >
              {formatSourceLabel(clash.source)}
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : (
            <span className="source-text">{clash.source}</span>
          )}
        </div>

        <details className="cypher-details">
          <summary className="cypher-toggle-btn">
            <Code2 size={14} aria-hidden="true" />
            <span>{t.showCypher}</span>
          </summary>
          <div className="cypher-drawer">
            <div className="cypher-drawer-bar">
              <span className="cypher-file">{clash.querySource}</span>
              <button type="button" className="copy-btn" onClick={handleCopy}>
                {copied ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                {copied ? t.copiedLabel : t.copyLabel}
              </button>
            </div>
            <pre className="cypher-code">{clash.cypher}</pre>
            <div className="cypher-params">
              <span className="params-label">Params:</span>
              <code>{JSON.stringify(clash.params)}</code>
            </div>
          </div>
        </details>
      </div>
    </article>
  );
}

function formatSourceLabel(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    if (host.includes('fda.gov')) return 'FDA Drug Interaction & Safety Guidance';
    if (host.includes('dailymed')) return 'DailyMed (NIH / NLM Drug Label)';
    return host;
  } catch {
    return url;
  }
}
