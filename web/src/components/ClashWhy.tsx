// The expandable "Why this clash?" part of a card: one diagram and query per reason.
import { ChevronDown } from 'lucide-react';
import { STRINGS, localizeClash, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import type { ClashItem } from '../types';
import { ClashTelemetry } from './ClashTelemetry';
import { PathDiagram } from './PathDiagram';
import { QueryDetails } from './QueryDetails';

function ClashReason({ clash, lang }: { clash: ClashItem; lang: Lang }) {
  const t = STRINGS[lang];
  const text = localizeClash(clash, lang);
  return (
    <section className="clash-reason">
      <h4 className="clash-reason-title">{text.title}</h4>
      <p className="clash-reason-text">{text.summary}</p>
      <PathDiagram path={clash.path} severity={clash.severity} lang={lang} />
      <div className="clash-reason-tech">
        <span className="hop-count">{t.hopPath(Math.floor(clash.path.length / 2))}</span>
        {clash.telemetry && <ClashTelemetry telemetry={clash.telemetry} />}
        <QueryDetails t={t} cypher={clash.cypher} querySource={clash.querySource} params={clash.params} />
      </div>
    </section>
  );
}

export function ClashWhy({ clashes, lang, defaultOpen }: { clashes: ClashItem[]; lang: Lang; defaultOpen: boolean }) {
  return (
    <details className="clash-why" open={defaultOpen}>
      <summary className="clash-why-summary">
        {CLASH_CARD_STRINGS[lang].why}
        <ChevronDown size={16} className="disclosure-chevron" aria-hidden="true" />
      </summary>
      {clashes.map((clash) => (
        <ClashReason key={clash.id} clash={clash} lang={lang} />
      ))}
    </details>
  );
}
