// Right column of the Warnings screen: poised porcelain hero card, animated mg figure, C's dose strip, actions, and secondary rows.
import NumberFlow, { useCanAnimate } from '@number-flow/react';
import { CaretRight, Clock, ForkKnife, Sparkle, WarningCircle, WarningOctagon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { clashAction, combinationTitle } from '../clashCopy';
import { parseDoseFact, type DoseFact } from '../doseFacts';
import { findingCalmSummary, findingHeadline, type WarningFinding } from '../findingsModel';
import { STRINGS, type Lang } from '../i18n';
import { BRAIN_LOAD_STRINGS } from '../i18n/brainLoad';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { LOOK_STRINGS } from '../i18n/look';
import { TRIPLE_RISK_STRINGS } from '../i18n/tripleRisk';
import type { CountryCode } from '../types';
import { DoseStrip } from './DoseStrip';
import { HeroActionStrip } from './HeroActionStrip';
import { HeroEyebrow, HeroNonNumericBlock } from './WarningsHeroBody';

interface WarningsHeroProps {
  findings: readonly WarningFinding[];
  activeFinding: WarningFinding;
  activePerson: string;
  lang: Lang;
  country: CountryCode;
  aiLoading: boolean;
  aiDisabled?: boolean;
  askTestId?: string;
  compareOpen?: boolean;
  onSelectFinding: (id: string) => void;
  onAskAi: () => void;
  onSeeWhy: () => void;
  onToggleCompare?: () => void;
  onTryNote?: () => void;
}

const fmtMg = (n: number) => n.toLocaleString('en-US');

function HeroDoseHeader({ fact, lang }: { fact: DoseFact; lang: Lang }) {
  const cs = CLASH_CARD_STRINGS[lang];
  const canAnimate = useCanAnimate({ respectMotionPreference: true });
  const [animatedValue, setAnimatedValue] = useState(0);
  useEffect(() => {
    if (!canAnimate) return;
    const raf = requestAnimationFrame(() => setAnimatedValue(fact.totalMg));
    return () => cancelAnimationFrame(raf);
  }, [fact.totalMg, canAnimate]);

  const daily = fact.kind === 'daily';
  return (
    <div className="mc-dose-figure-row">
      <div className="mc-hero-num tnum">
        <span className="sr-only">{`${fmtMg(fact.totalMg)} mg`}</span>
        <span aria-hidden="true">
          <NumberFlow value={canAnimate ? animatedValue : fact.totalMg} locales="en-US" format={{ useGrouping: true }} suffix=" mg" animated={canAnimate} />
        </span>
      </div>
      {daily && fact.isOver ? (
        <span className="mc-dose-over-tag tnum">{cs.overLimit(fmtMg(fact.overMg))}</span>
      ) : (
        fact.ingredient && <span className="mc-pill mc-pill-calm mc-dose-ing-tag">{fact.ingredient}</span>
      )}
    </div>
  );
}

function HeroDoseBlock({ fact, brands, lang }: { fact: DoseFact; brands: string[]; lang: Lang }) {
  const cs = CLASH_CARD_STRINGS[lang];
  const ls = LOOK_STRINGS[lang];
  const daily = fact.kind === 'daily';
  const joinedBrands = brands.join(' + ');
  return (
    <div className="mc-hero-dose" data-testid="dose-meter">
      <HeroDoseHeader fact={fact} lang={lang} />
      <p className="mc-hero-sub">
        {daily ? ls.heroDayUnitOf(fact.ingredient, joinedBrands) : ls.heroCombinedUnitOf(fact.ingredient, joinedBrands)}
      </p>
      {daily && fact.breakdown && (
        <p className="mc-hero-math tnum" data-testid="dose-breakdown">{cs.doseBreakdown(fact.breakdown)}</p>
      )}
      {daily ? (
        <DoseStrip fact={fact} brands={brands} lang={lang} />
      ) : (
        <div className="mc-lim">
          {fact.limitMg !== null && <span>{cs.adultLimit(fmtMg(fact.limitMg))}</span>}
          <span className="mc-lim-unknown">{cs.dailyUnknown}</span>
        </div>
      )}
    </div>
  );
}

function AlsoRowIcon({ finding }: { finding: WarningFinding }) {
  if (finding.kind === 'triple' || finding.kind === 'brain') {
    return <WarningOctagon size={18} weight="duotone" className="mc-also-icon is-major" aria-hidden="true" />;
  }
  const type = finding.group.lead.type;
  if (type === 'spacing') return <Clock size={18} weight="duotone" className="mc-also-icon is-amber" aria-hidden="true" />;
  if (type === 'food_interaction') return <ForkKnife size={18} weight="duotone" className="mc-also-icon is-amber" aria-hidden="true" />;
  return finding.severity === 'major' ? (
    <WarningOctagon size={18} weight="duotone" className="mc-also-icon is-major" aria-hidden="true" />
  ) : (
    <WarningCircle size={18} weight="duotone" className="mc-also-icon is-amber" aria-hidden="true" />
  );
}

function HeroAlsoList({
  others, lang, country, onSelectFinding,
}: {
  others: readonly WarningFinding[];
  lang: Lang;
  country: CountryCode;
  onSelectFinding: (id: string) => void;
}) {
  if (others.length === 0) return null;
  return (
    <ul className="mc-also-list" aria-label={LOOK_STRINGS[lang].tabWarnings}>
      {others.map((f) => (
        <li key={f.id}>
          <button type="button" className="mc-also-btn" onClick={() => onSelectFinding(f.id)}>
            <AlsoRowIcon finding={f} />
            <span className="mc-also-text">{findingCalmSummary(f, lang, country)}</span>
            <CaretRight size={15} weight="bold" className="mc-also-chev" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function findingTodo(finding: WarningFinding, lang: Lang): string {
  if (finding.kind === 'triple') return TRIPLE_RISK_STRINGS[lang].todo;
  if (finding.kind === 'brain') return BRAIN_LOAD_STRINGS[lang].todo;
  return clashAction(finding.group, lang);
}

function findingAriaTitle(finding: WarningFinding, badge: string, lang: Lang): string {
  if (finding.kind === 'triple') return TRIPLE_RISK_STRINGS[lang].sheetHeading;
  if (finding.kind === 'brain') return BRAIN_LOAD_STRINGS[lang].sheetHeading;
  return `${badge}: ${combinationTitle(finding.group.lead)}`;
}

export function WarningsHero(props: WarningsHeroProps) {
  const {
    findings, activeFinding, activePerson, lang, country, aiLoading, aiDisabled = false, askTestId,
    compareOpen, onSelectFinding, onAskAi, onSeeWhy, onToggleCompare, onTryNote,
  } = props;
  const t = STRINGS[lang];
  const ls = LOOK_STRINGS[lang];
  const dose = activeFinding.kind === 'clash' ? parseDoseFact(activeFinding.group.lead) : null;
  const others = findings.filter((f) => f.id !== activeFinding.id);
  const badge = activeFinding.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge;

  return (
    <article id="first-clash-card" className={`mc-say clash-card clash-${activeFinding.severity}`} aria-label={findingAriaTitle(activeFinding, badge, lang)}>
      <div className="mc-say-top">
        <HeroEyebrow finding={activeFinding} lang={lang} />
        <h1 className="mc-hero-heading">{findingHeadline(activeFinding, activePerson, lang, country)}</h1>
        {dose && activeFinding.kind === 'clash' ? (
          <HeroDoseBlock fact={dose} brands={activeFinding.group.lead.brands} lang={lang} />
        ) : (
          <HeroNonNumericBlock finding={activeFinding} lang={lang} />
        )}
        <p className="mc-do" data-testid="clash-action">{findingTodo(activeFinding, lang)}</p>
        <div className="mc-act">
          <button type="button" className="mc-btn mc-btn-primary" data-testid={askTestId} disabled={aiLoading || aiDisabled} onClick={onAskAi}>
            <Sparkle size={18} weight="duotone" aria-hidden="true" />
            <span>{ls.askAiCheck}</span>
          </button>
          <button type="button" className="mc-btn mc-btn-secondary" onClick={onSeeWhy}>
            <span>{ls.seeWhy}</span>
          </button>
        </div>
        <HeroActionStrip lang={lang} compareOpen={compareOpen} onToggleCompare={onToggleCompare} onTryNote={onTryNote} />
      </div>
      <HeroAlsoList others={others} lang={lang} country={country} onSelectFinding={onSelectFinding} />
    </article>
  );
}
