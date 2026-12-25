// One detailed card per medicine combination: badges, dose bar, consequence, what to do, sources, and expandable "Why".
import { ChatCircleDots, Clock, WarningCircle, WarningOctagon } from '@phosphor-icons/react';
import { clashAction, clashConsequence, combinationTitle } from '../clashCopy';
import type { ClashGroup } from '../clashGroups';
import { parseDoseFact } from '../doseFacts';
import { clashTypeLabel, STRINGS, type Lang, type UiStrings } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import type { ClashItem, CountryCode } from '../types';
import { ClashSources } from './ClashSources';
import { ClashWhy } from './ClashWhy';
import { DoseMeter } from './DoseMeter';

interface ClashCardProps {
  group: ClashGroup;
  lang?: Lang;
  country?: CountryCode;
  id?: string;
  selected?: boolean;
  whyOpen?: boolean;
  onSelect?: () => void;
}

function CardBadges({ t, lang, group, clashes }: { t: UiStrings; lang: Lang; group: ClashGroup; clashes: ClashItem[] }) {
  const isMajor = group.severity === 'major';
  const spacing = Math.max(0, ...clashes.map((c) => c.spacingHours ?? 0));
  const typeLabels = [...new Set(clashes.map((c) => clashTypeLabel(c, lang)))];
  return (
    <div className="mc-card-badges">
      <span className={`mc-pill ${isMajor ? 'mc-pill-major' : 'mc-pill-moderate'}`}>
        {isMajor ? (
          <WarningOctagon size={14} weight="duotone" aria-hidden="true" />
        ) : (
          <WarningCircle size={14} weight="duotone" aria-hidden="true" />
        )}
        {isMajor ? t.majorClashBadge : t.moderateClashBadge}
      </span>
      {typeLabels.map((label) => (
        <span key={label} className="mc-pill mc-pill-calm">
          {label}
        </span>
      ))}
      {spacing > 0 && (
        <span className="mc-pill mc-pill-calm" data-testid="clash-spacing-pill">
          <Clock size={13} weight="duotone" aria-hidden="true" />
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
    <div className="mc-spacing-note" data-testid="clash-spacing-advice">
      <Clock size={15} weight="duotone" aria-hidden="true" />
      <span>{advice}</span>
    </div>
  );
}

export function ClashCard({ group, lang = 'en', country = 'in', id, selected = false, whyOpen = false, onSelect }: ClashCardProps) {
  const t = STRINGS[lang];
  const s = CLASH_CARD_STRINGS[lang];
  const clashes = [group.lead, ...group.others];
  const dose = parseDoseFact(group.lead);
  const title = combinationTitle(group.lead);
  const badge = group.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;

  return (
    <article
      id={id}
      data-clash-id={group.lead.id}
      className={`clash-card mc-detail-card clash-${group.severity}${selected ? ' is-selected' : ''}`}
      aria-label={`${badge}: ${title}`}
      onClick={onSelect}
    >
      <div className="mc-card-grid">
        <div className="mc-card-primary">
          <CardBadges t={t} lang={lang} group={group} clashes={clashes} />
          <h3 className="mc-detail-title">{title}</h3>
          {dose && <DoseMeter s={s} fact={dose} brands={group.lead.brands} lang={lang} />}
          <p className="mc-detail-consequence">{clashConsequence(group.lead, lang)}</p>
          {group.others.map((c) => (
            <p key={c.id} className="mc-detail-also">
              <strong>{s.also}:</strong> {clashConsequence(c, lang)}
            </p>
          ))}
          <SpacingAdvice clashes={clashes} />
          <ClashSources t={t} s={s} sources={clashes.map((c) => c.source)} />
        </div>
        <div className="mc-card-aside">
          <p className="mc-detail-action">
            <ChatCircleDots size={18} weight="duotone" aria-hidden="true" />
            <span><strong>{s.whatToDo}:</strong> {clashAction(group, lang)}</span>
          </p>
          <ClashWhy group={group} clashes={clashes} lang={lang} country={country} defaultOpen={whyOpen} />
        </div>
      </div>
    </article>
  );
}
