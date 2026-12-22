// Warning for a painkiller, a blood pressure medicine and a water pill in one cabinet (queries/triple_risk.cypher).
import { MessageCircleQuestion, ShieldAlert } from 'lucide-react';
import type { Lang } from '../i18n';
import { TRIPLE_RISK_STRINGS } from '../i18n/tripleRisk';
import { TRIPLE_SOURCES, tripleBrands, type TripleRisk } from '../tripleRisk';
import '../styles/triple-risk.css';

interface TripleRiskCardProps {
  risk: TripleRisk;
  sourceLabel: string;
  lang: Lang;
}

export function TripleRiskCard({ risk, sourceLabel, lang }: TripleRiskCardProps) {
  const s = TRIPLE_RISK_STRINGS[lang];
  return (
    <article className="clash-card clash-major triple-card" data-testid="triple-risk" aria-label={s.sheetHeading}>
      <div className="clash-badges">
        <span className="severity-pill pill-major">
          <ShieldAlert size={14} aria-hidden="true" />
          {s.badge}
        </span>
        <span className="type-pill">{s.kind}</span>
      </div>
      <h3 className="clash-title">{tripleBrands(risk).join(' + ')}</h3>
      <ul className="triple-roles">
        {risk.members.map((m) => (
          <li key={`${m.role}-${m.brandKey}-${m.ingredient}`}>
            <span>{s.roles[m.role]}</span>
            <strong>{m.brand}</strong>
            <span>{m.ingredient}</span>
          </li>
        ))}
      </ul>
      <p className="clash-consequence">{s.body}</p>
      <p className="triple-note">{s.pairNote}</p>
      <p className="clash-action">
        <MessageCircleQuestion size={18} aria-hidden="true" />
        <span>
          <strong>{s.todoLabel}</strong> {s.todo}
        </span>
      </p>
      <p className="triple-sources">
        {sourceLabel}{' '}
        {TRIPLE_SOURCES.map((src, i) => (
          <span key={src.url}>
            {i > 0 && ' · '}
            <a href={src.url} target="_blank" rel="noopener noreferrer">
              {src.name}
            </a>
            <span className="print-only-url"> ({src.url})</span>
          </span>
        ))}
      </p>
      <p className="triple-sources hood-only">
        <code>queries/triple_risk.cypher</code>
      </p>
    </article>
  );
}
