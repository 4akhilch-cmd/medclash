// Hero card eyebrow pills and non-numeric finding body (split from WarningsHero to stay modular and under 250 lines).
import { Clock, WarningCircle, WarningOctagon } from '@phosphor-icons/react';
import { clashConsequence } from '../clashCopy';
import type { WarningFinding } from '../findingsModel';
import { clashTypeLabel, STRINGS, type Lang } from '../i18n';
import { BRAIN_LOAD_STRINGS } from '../i18n/brainLoad';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { MEAL_STRINGS } from '../i18n/meals';
import { TRIPLE_RISK_STRINGS } from '../i18n/tripleRisk';
import { mealNames } from '../meals';
import type { CabinetLoadMember } from './CabinetLoadCard';

function SeverityPill({ isMajor, label }: { isMajor: boolean; label: string }) {
  return (
    <span className={`mc-pill ${isMajor ? 'mc-pill-major' : 'mc-pill-moderate'}`}>
      {isMajor ? (
        <WarningOctagon size={14} weight="duotone" aria-hidden="true" />
      ) : (
        <WarningCircle size={14} weight="duotone" aria-hidden="true" />
      )}
      {label}
    </span>
  );
}

export function HeroEyebrow({ finding, lang }: { finding: WarningFinding; lang: Lang }) {
  const t = STRINGS[lang];
  if (finding.kind === 'triple' || finding.kind === 'brain') {
    const s = finding.kind === 'triple' ? TRIPLE_RISK_STRINGS[lang] : BRAIN_LOAD_STRINGS[lang];
    return (
      <div className="mc-hero-eyebrow">
        <SeverityPill isMajor label={s.badge} />
        <span className="mc-pill mc-pill-calm">{s.kind}</span>
      </div>
    );
  }
  const { group } = finding;
  const isMajor = group.severity === 'major';
  const spacing = Math.max(0, ...[group.lead, ...group.others].map((c) => c.spacingHours ?? 0));
  return (
    <div className="mc-hero-eyebrow">
      <SeverityPill isMajor={isMajor} label={isMajor ? t.majorClashBadge : t.moderateClashBadge} />
      <span className="mc-pill mc-pill-calm">{clashTypeLabel(group.lead, lang)}</span>
      {spacing > 0 && (
        <span className="mc-pill mc-pill-calm" data-testid="clash-spacing-pill">
          <Clock size={14} weight="duotone" aria-hidden="true" />
          {t.spacingBadge(spacing)}
        </span>
      )}
    </div>
  );
}

function HeroLoadList({ body, members }: { body: string; members: readonly CabinetLoadMember[] }) {
  return (
    <div className="mc-hero-callout is-major">
      <ul className="mc-hero-triple-list">
        {members.map((m) => (
          <li key={m.key}>
            {m.role && <span className="mc-triple-role">{m.role}</span>}
            <strong>{m.brand}</strong>
            <span className="mc-triple-ing">{m.ingredient}</span>
          </li>
        ))}
      </ul>
      <p className="mc-hero-body">{body}</p>
    </div>
  );
}

function loadMembersFor(finding: Extract<WarningFinding, { kind: 'triple' | 'brain' }>, lang: Lang) {
  if (finding.kind === 'triple') {
    const ts = TRIPLE_RISK_STRINGS[lang];
    return {
      body: ts.body,
      members: finding.triple.members.map((m) => ({
        key: `${m.role}-${m.brandKey}-${m.ingredient}`,
        role: ts.roles[m.role],
        brand: m.brand,
        ingredient: m.ingredient,
      })),
    };
  }
  return {
    body: BRAIN_LOAD_STRINGS[lang].body,
    members: finding.brain.members.map((m) => ({
      key: `${m.brandKey}-${m.ingredient}`,
      brand: m.brand,
      ingredient: m.ingredient,
    })),
  };
}

export function HeroNonNumericBlock({ finding, lang }: { finding: WarningFinding; lang: Lang }) {
  if (finding.kind === 'triple' || finding.kind === 'brain') {
    const { body, members } = loadMembersFor(finding, lang);
    return <HeroLoadList body={body} members={members} />;
  }
  const cs = CLASH_CARD_STRINGS[lang];
  const { group } = finding;
  return (
    <div className={`mc-hero-callout ${group.severity === 'major' ? 'is-major' : 'is-moderate'}`}>
      <p className="mc-hero-body">{clashConsequence(group.lead, lang)}</p>
      {group.lead.meals && (
        <p className="mc-hero-extra" data-testid="clash-meals">
          <strong>{MEAL_STRINGS[lang].from}:</strong> {mealNames(group.lead.meals, lang)}
        </p>
      )}
      {group.others.map((other) => (
        <p key={other.id} className="mc-hero-extra">
          <strong>{cs.also}:</strong> {clashConsequence(other, lang)}
        </p>
      ))}
    </div>
  );
}
