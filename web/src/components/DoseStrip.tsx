// C's segmented dose pill strip: one chip per dose with its mg, red crossing chip, limit hairline, and legend.
import type { CSSProperties } from 'react';
import type { DailyDoseFact } from '../doseFacts';
import { buildDoseStripModel, type DoseChip, type DoseStripModel } from '../doseStrip';
import type { Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { DOSE_STRIP_STRINGS } from '../i18n/doseStrip';

const fmtMg = (n: number) => n.toLocaleString('en-US');

interface DoseStripProps {
  fact: DailyDoseFact;
  brands: readonly string[];
  lang: Lang;
}

function chipStyle(chip: DoseChip): CSSProperties | undefined {
  if (chip.state !== 'crossing' || chip.safePct <= 0) return undefined;
  const base = chip.brandIndex === 0 ? 'var(--tick-a)' : 'var(--tick-b)';
  return {
    backgroundImage: `linear-gradient(90deg, ${base} 0 ${chip.safePct}%, var(--rani) ${chip.safePct}% 100%)`,
  };
}

function chipClass(chip: DoseChip): string {
  const brand = chip.brandIndex === 0 ? 'is-brand-a' : 'is-brand-b';
  const state = chip.state === 'crossing' ? ' is-crossing' : chip.state === 'over' ? ' is-over' : '';
  return `mc-dose-chip ${brand}${state}`;
}

function StripLegend({ model, fact, lang }: { model: DoseStripModel; fact: DailyDoseFact; lang: Lang }) {
  const ds = DOSE_STRIP_STRINGS[lang];
  return (
    <div className="mc-gauge-foot tnum">
      <div className="mc-gauge-key">
        {model.terms.map((term, idx) => (
          <span key={`${term.brand}-${idx}`}>
            <i className={`mc-key-chip ${idx === 0 ? 'is-a' : 'is-b'}`} aria-hidden="true" />
            <span>
              {term.brand ? `${term.brand} ` : ''}({term.count} × {fmtMg(term.mg)} mg)
            </span>
          </span>
        ))}
        {fact.isOver && (
          <span>
            <i className="mc-key-chip is-over" aria-hidden="true" />
            <span>{ds.overLegend(fmtMg(fact.overMg))}</span>
          </span>
        )}
      </div>
      <span className="mc-gauge-limit-num">{fmtMg(fact.limitMg)} mg</span>
    </div>
  );
}

function StripTrack({ model }: { model: DoseStripModel }) {
  const cols = [
    ...model.chips.map((c) => `${c.mg}fr`),
    ...(model.remainderMg > 0 ? [`${model.remainderMg}fr`] : []),
  ].join(' ');
  const dense = model.chips.length >= 10 || model.grouped ? ' is-dense' : '';

  return (
    <div className="mc-tick-strip-wrap">
      <div className={`mc-tick-strip${dense}`} style={{ gridTemplateColumns: cols }}>
        {model.chips.map((chip) => (
          <div key={chip.key} className={chipClass(chip)} style={chipStyle(chip)}>
            {chip.label}
          </div>
        ))}
        {model.remainderMg > 0 && <div className="mc-dose-remainder" aria-hidden="true" />}
      </div>
      <div className="mc-limit-hairline" style={{ left: `${model.limitPct}%` }} aria-hidden="true" />
    </div>
  );
}

function stripCopy(fact: DailyDoseFact, model: DoseStripModel, lang: Lang) {
  const cs = CLASH_CARD_STRINGS[lang];
  const ds = DOSE_STRIP_STRINGS[lang];
  const verdict = fact.isOver
    ? cs.overLimit(fmtMg(fact.overMg))
    : fact.totalMg === fact.limitMg
      ? cs.atLimit
      : cs.withinLimit;
  const statusText = fact.isOver && model.crossingDose !== null ? ds.doseCrossesLimit(model.crossingDose) : verdict;
  const ariaLabel = `${cs.perDay(fmtMg(fact.totalMg))}. ${cs.adultLimit(fmtMg(fact.limitMg))}. ${verdict}. ${statusText}.`;
  return { limitLabel: cs.adultLimit(fmtMg(fact.limitMg)), statusText, ariaLabel };
}

export function DoseStrip({ fact, brands, lang }: DoseStripProps) {
  const model = buildDoseStripModel(fact, brands);
  const { limitLabel, statusText, ariaLabel } = stripCopy(fact, model, lang);

  return (
    <div className="mc-gauge-well" role="img" aria-label={ariaLabel} data-testid="dose-strip">
      <div className="mc-gauge-head tnum">
        <span className="mc-gauge-limit-label">{limitLabel}</span>
        <span className={`mc-gauge-status${fact.isOver ? ' is-over' : ''}`} data-testid="dose-crossing-note">
          {statusText}
        </span>
      </div>
      <StripTrack model={model} />
      <StripLegend model={model} fact={fact} lang={lang} />
    </div>
  );
}
