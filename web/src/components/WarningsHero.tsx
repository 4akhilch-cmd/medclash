// Right column of the Warnings screen: plain-language heading, animated mg dose bar (or non-numeric card), actions, and calm secondary rows.
import { MEAL_STRINGS } from '../i18n/meals';
import { mealNames } from '../meals';
import NumberFlow, { useCanAnimate } from '@number-flow/react';
import {
  Clock,
  ForkKnife,
  Sparkle,
  WarningCircle,
  WarningOctagon,
} from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { clashAction, clashConsequence, combinationTitle } from '../clashCopy';
import { doseBar, parseDoseFact, type DailyDoseFact, type DoseFact } from '../doseFacts';
import {
  findingCalmSummary,
  findingHeadline,
  type WarningFinding,
} from '../findingsModel';
import { STRINGS, type Lang } from '../i18n';
import { BRAIN_LOAD_STRINGS } from '../i18n/brainLoad';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { LOOK_STRINGS } from '../i18n/look';
import { TRIPLE_RISK_STRINGS } from '../i18n/tripleRisk';
import type { CountryCode } from '../types';
import type { CabinetLoadMember } from './CabinetLoadCard';

interface WarningsHeroProps {
  findings: readonly WarningFinding[];
  activeFinding: WarningFinding;
  activePerson: string;
  lang: Lang;
  country: CountryCode;
  aiLoading: boolean;
  aiDisabled?: boolean;
  askTestId?: string;
  onSelectFinding: (id: string) => void;
  onAskAi: () => void;
  onSeeWhy: () => void;
}

const fmtMg = (n: number) => n.toLocaleString('en-US');

function HeroDoseBar({ fact, lang }: { fact: DailyDoseFact; lang: Lang }) {
  const cs = CLASH_CARD_STRINGS[lang];
  const { fillPct, limitPct } = doseBar(fact);
  const verdict = fact.isOver
    ? cs.overLimit(fmtMg(fact.overMg))
    : fact.totalMg === fact.limitMg
      ? cs.atLimit
      : cs.withinLimit;

  const trackBg = fact.isOver
    ? `linear-gradient(90deg, var(--peacock) ${limitPct}%, var(--rani) ${limitPct}%)`
    : `linear-gradient(90deg, var(--peacock) ${fillPct}%, #CFE0DD ${fillPct}%)`;

  return (
    <>
      <div
        className="mc-bar"
        role="img"
        style={{ background: trackBg }}
        aria-label={`${cs.perDay(fmtMg(fact.totalMg))}. ${cs.adultLimit(fmtMg(fact.limitMg))}. ${verdict}.`}
      >
        <i style={{ left: `${limitPct}%` }} aria-hidden="true" />
      </div>
      <div className="mc-lim">
        <span>{cs.adultLimit(fmtMg(fact.limitMg))}</span>
        <em className={fact.isOver ? 'is-over' : ''}>{verdict}</em>
      </div>
    </>
  );
}

function HeroDoseBlock({ fact, brands, lang }: { fact: DoseFact; brands: string[]; lang: Lang }) {
  const cs = CLASH_CARD_STRINGS[lang];
  const ls = LOOK_STRINGS[lang];
  const canAnimate = useCanAnimate({ respectMotionPreference: true });
  const [animatedValue, setAnimatedValue] = useState(0);

  useEffect(() => {
    if (!canAnimate) return;
    const raf = requestAnimationFrame(() => setAnimatedValue(fact.totalMg));
    return () => cancelAnimationFrame(raf);
  }, [fact.totalMg, canAnimate]);

  const displayValue = canAnimate ? animatedValue : fact.totalMg;

  const daily = fact.kind === 'daily';
  const joinedBrands = brands.join(' + ');
  const formatted = fmtMg(fact.totalMg);

  return (
    <div className="mc-hero-dose" data-testid="dose-meter">
      <div className="mc-hero-num">
        <span className="sr-only">{daily ? cs.perDay(formatted) : cs.perCombinedDose(formatted)}</span>
        <span aria-hidden="true">
          <NumberFlow
            value={displayValue}
            locales="en-US"
            format={{ useGrouping: true }}
            suffix=" mg"
            animated={canAnimate}
          />
        </span>
      </div>
      <p className="mc-hero-sub">
        {daily
          ? ls.heroDayUnitOf(fact.ingredient, joinedBrands)
          : ls.heroCombinedUnitOf(fact.ingredient, joinedBrands)}
      </p>
      {daily && fact.breakdown && (
        <p className="mc-hero-math" data-testid="dose-breakdown">
          {cs.doseBreakdown(fact.breakdown)}
        </p>
      )}
      {daily ? (
        <HeroDoseBar fact={fact} lang={lang} />
      ) : (
        <div className="mc-lim">
          {fact.limitMg !== null && <span>{cs.adultLimit(fmtMg(fact.limitMg))}</span>}
          <span className="mc-lim-unknown">{cs.dailyUnknown}</span>
        </div>
      )}
    </div>
  );
}

function HeroLoadCallout({
  badge,
  kind,
  body,
  members,
}: {
  badge: string;
  kind: string;
  body: string;
  members: readonly CabinetLoadMember[];
}) {
  return (
    <div className="mc-hero-callout is-major">
      <div className="mc-hero-pills">
        <span className="mc-pill mc-pill-major">
          <WarningOctagon size={15} weight="duotone" aria-hidden="true" />
          {badge}
        </span>
        <span className="mc-pill mc-pill-calm">{kind}</span>
      </div>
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

function HeroNonNumericBlock({ finding, lang }: { finding: WarningFinding; lang: Lang }) {
  const t = STRINGS[lang];
  const cs = CLASH_CARD_STRINGS[lang];

  if (finding.kind === 'triple') {
    const ts = TRIPLE_RISK_STRINGS[lang];
    return (
      <HeroLoadCallout
        badge={ts.badge}
        kind={ts.kind}
        body={ts.body}
        members={finding.triple.members.map((m) => ({
          key: `${m.role}-${m.brandKey}-${m.ingredient}`,
          role: ts.roles[m.role],
          brand: m.brand,
          ingredient: m.ingredient,
        }))}
      />
    );
  }

  if (finding.kind === 'brain') {
    const bs = BRAIN_LOAD_STRINGS[lang];
    return (
      <HeroLoadCallout
        badge={bs.badge}
        kind={bs.kind}
        body={bs.body}
        members={finding.brain.members.map((m) => ({
          key: `${m.brandKey}-${m.ingredient}`,
          brand: m.brand,
          ingredient: m.ingredient,
        }))}
      />
    );
  }

  const { group } = finding;
  const isMajor = group.severity === 'major';
  const spacing = Math.max(0, ...[group.lead, ...group.others].map((c) => c.spacingHours ?? 0));

  return (
    <div className={`mc-hero-callout ${isMajor ? 'is-major' : 'is-moderate'}`}>
      <div className="mc-hero-pills">
        <span className={`mc-pill ${isMajor ? 'mc-pill-major' : 'mc-pill-moderate'}`}>
          {isMajor ? (
            <WarningOctagon size={15} weight="duotone" aria-hidden="true" />
          ) : (
            <WarningCircle size={15} weight="duotone" aria-hidden="true" />
          )}
          {isMajor ? t.majorClashBadge : t.moderateClashBadge}
        </span>
        <span className="mc-pill mc-pill-calm">{t.clashTypes[group.lead.type]}</span>
        {spacing > 0 && (
          <span className="mc-pill mc-pill-calm" data-testid="clash-spacing-pill">
            <Clock size={14} weight="duotone" aria-hidden="true" />
            {t.spacingBadge(spacing)}
          </span>
        )}
      </div>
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

function AlsoRowIcon({ finding }: { finding: WarningFinding }) {
  if (finding.kind === 'triple' || finding.kind === 'brain') {
    return <WarningOctagon size={20} weight="duotone" className="mc-also-icon is-major" aria-hidden="true" />;
  }
  const type = finding.group.lead.type;
  if (type === 'spacing') return <Clock size={20} weight="duotone" className="mc-also-icon is-amber" aria-hidden="true" />;
  if (type === 'food_interaction') return <ForkKnife size={20} weight="duotone" className="mc-also-icon is-amber" aria-hidden="true" />;
  return finding.severity === 'major' ? (
    <WarningOctagon size={20} weight="duotone" className="mc-also-icon is-major" aria-hidden="true" />
  ) : (
    <WarningCircle size={20} weight="duotone" className="mc-also-icon is-amber" aria-hidden="true" />
  );
}

export function WarningsHero(props: WarningsHeroProps) {
  const {
    findings,
    activeFinding,
    activePerson,
    lang,
    country,
    aiLoading,
    aiDisabled = false,
    askTestId,
    onSelectFinding,
    onAskAi,
    onSeeWhy,
  } = props;
  const t = STRINGS[lang];
  const ls = LOOK_STRINGS[lang];
  const headline = findingHeadline(activeFinding, activePerson, lang, country);
  const dose = activeFinding.kind === 'clash' ? parseDoseFact(activeFinding.group.lead) : null;
  const todo =
    activeFinding.kind === 'triple'
      ? TRIPLE_RISK_STRINGS[lang].todo
      : activeFinding.kind === 'brain'
        ? BRAIN_LOAD_STRINGS[lang].todo
        : clashAction(activeFinding.group, lang);
  const others = findings.filter((f) => f.id !== activeFinding.id);
  const badge = activeFinding.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;
  const ariaTitle =
    activeFinding.kind === 'triple'
      ? TRIPLE_RISK_STRINGS[lang].sheetHeading
      : activeFinding.kind === 'brain'
        ? BRAIN_LOAD_STRINGS[lang].sheetHeading
        : `${badge}: ${combinationTitle(activeFinding.group.lead)}`;

  return (
    <article
      id="first-clash-card"
      className={`mc-say clash-card clash-${activeFinding.severity}`}
      aria-label={ariaTitle}
    >
      <h1 className="mc-hero-heading">{headline}</h1>

      {dose && activeFinding.kind === 'clash' ? (
        <HeroDoseBlock fact={dose} brands={activeFinding.group.lead.brands} lang={lang} />
      ) : (
        <HeroNonNumericBlock finding={activeFinding} lang={lang} />
      )}

      <p className="mc-do" data-testid="clash-action">
        {todo}
      </p>

      <div className="mc-act">
        <button
          type="button"
          className="mc-btn mc-btn-primary"
          data-testid={askTestId}
          disabled={aiLoading || aiDisabled}
          onClick={onAskAi}
        >
          <Sparkle size={20} weight="duotone" aria-hidden="true" />
          <span>{ls.askAiCheck}</span>
        </button>
        <button type="button" className="mc-btn mc-btn-secondary" onClick={onSeeWhy}>
          <span>{ls.seeWhy}</span>
        </button>
      </div>

      {others.length > 0 && (
        <ul className="mc-also-list" aria-label={ls.tabWarnings}>
          {others.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                className="mc-also-btn"
                onClick={() => onSelectFinding(f.id)}
              >
                <AlsoRowIcon finding={f} />
                <span>{findingCalmSummary(f, lang, country)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
