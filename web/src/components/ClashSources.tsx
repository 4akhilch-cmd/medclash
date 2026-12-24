// Source links for a clash card, one per distinct source.
import { ArrowSquareOut } from '@phosphor-icons/react';
import type { UiStrings } from '../i18n';
import type { ClashCardStrings } from '../i18n/clashCard';

interface ClashSourcesProps {
  t: UiStrings;
  s: ClashCardStrings;
  sources: string[];
}

export function formatSourceTitle(url: string, titles: ClashCardStrings['sourceTitles']): string {
  const { hostname, searchParams } = new URL(url);
  const host = hostname.replace(/^www\./, '');
  if (host.includes('dailymed')) {
    const drug = searchParams.get('query');
    return drug ? `${titles.dailymed}: ${drug}` : titles.dailymed;
  }
  return host.endsWith('fda.gov') ? titles.fda : host;
}

export function SourceItem({ source, s }: { source: string; s: ClashCardStrings }) {
  if (!/^https?:\/\//i.test(source) || !URL.canParse(source)) return <span className="source-text">{source}</span>;
  return (
    <a href={source} target="_blank" rel="noopener noreferrer" className="source-link">
      {formatSourceTitle(source, s.sourceTitles)}
      <ArrowSquareOut size={14} weight="duotone" aria-hidden="true" />
    </a>
  );
}

export function ClashSources({ t, s, sources }: ClashSourcesProps) {
  return (
    <div className="source-meta">
      <span className="source-label">{t.sourceLabel}</span>
      {[...new Set(sources)].map((source) => (
        <SourceItem key={source} source={source} s={s} />
      ))}
    </div>
  );
}
