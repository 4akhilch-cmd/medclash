// One card per medicine combination: what can happen, the number, what to do, the source, then the "why".
import { AlertOctagon, AlertTriangle, Clock, MessageCircleQuestion } from 'lucide-react';
import type { ClashGroup } from '../clashGroups';
import { clashAction, clashConsequence, combinationTitle } from '../clashCopy';
import { parseDoseFact } from '../doseFacts';
import { STRINGS, type Lang, type UiStrings } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import type { ClashItem, CountryCode } from '../types';
import { ClashSources } from './ClashSources';
import { ClashWhy } from './ClashWhy';
import { DoseMeter } from './DoseMeter';
import '../styles/clash-card.css';

interface ClashCardProps {
  group: ClashGroup;
  lang?: Lang;
  country?: CountryCode;
  id?: string;
  /** Opens the "why" diagram straight away. */
  whyOpen?: boolean;
}

function CardBadges({ t, group, clashes }: { t: UiStrings; group: ClashGroup; clashes: ClashItem[] }) {
  const isMajor = group.severity === 'major';
  const Icon = isMajor ? AlertOctagon : AlertTriangle;
  const spacing = Math.max(0, ...clashes.map((c) => c.spacingHours ?? 0));
  return (
    <div className="clash-badges">
      <span className={`severity-pill ${isMajor ? 'pill-major' : 'pill-moderate'}`}>
        <Icon size={14} aria-hidden="true" />
        {isMajor ? t.majorClashBadge : t.moderateClashBadge}
      </span>
      {[...new Set(clashes.map((c) => c.type))].map((type) => (
        <span key={type} className="type-pill">
          {t.clashTypes[type]}
        </span>
      ))}
      {spacing > 0 && (
        <span className="spacing-pill" data-testid="clash-spacing-pill">
          <Clock size={12} aria-hidden="true" />
          {t.spacingBadge(spacing)}
        </span>
      )}
    </div>
  );
}

function SpacingAdvice({ clashes }: { clashes: ClashItem[] }) {
  const advice = clashes.find((c) => c.type !== 'spacing' && c.spacingAdvice)?.spacingAdvice;
  if (!advice) return null;
  return (
    <div className="clash-spacing-callout" data-testid="clash-spacing-advice">
      <Clock size={14} aria-hidden="true" />
      <span>{advice}</span>
    </div>
  );
}

export function ClashCard({ group, lang = 'en', country = 'in', id, whyOpen = false }: ClashCardProps) {
  const t = STRINGS[lang];
  const s = CLASH_CARD_STRINGS[lang];
  const clashes = [group.lead, ...group.others];
  const dose = parseDoseFact(group.lead);
  const title = combinationTitle(group.lead);
  const badge = group.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;

  return (
    <article id={id} className={`clash-card clash-${group.severity}`} aria-label={`${badge}: ${title}`}>
      <CardBadges t={t} group={group} clashes={clashes} />
      <h3 className="clash-title">{title}</h3>
      {dose && <DoseMeter s={s} fact={dose} />}
      <p className="clash-consequence">{clashConsequence(group.lead, lang)}</p>
      {group.others.map((c) => (
        <p key={c.id} className="clash-also">
          <strong>{s.also}:</strong> {clashConsequence(c, lang)}
        </p>
      ))}
      <SpacingAdvice clashes={clashes} />
      <p className="clash-action" data-testid="clash-action">
        <MessageCircleQuestion size={18} aria-hidden="true" />
        <span>
          <strong>{s.whatToDo}:</strong> {clashAction(group, lang)}
        </span>
      </p>
      <ClashSources t={t} s={s} sources={clashes.map((c) => c.source)} />
      <ClashWhy group={group} clashes={clashes} lang={lang} country={country} defaultOpen={whyOpen} />
    </article>
  );
}
