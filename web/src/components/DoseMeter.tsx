// The headline number of a double-dose clash, with a bar against the adult daily limit.
import { doseBar, type DailyDoseFact, type DoseFact } from '../doseFacts';
import type { ClashCardStrings } from '../i18n/clashCard';

const mg = (n: number) => n.toLocaleString('en-US');

function DoseBar({ s, fact }: { s: ClashCardStrings; fact: DailyDoseFact }) {
  const { fillPct, limitPct } = doseBar(fact);
  const verdict = fact.isOver
    ? s.overLimit(mg(fact.overMg))
    : fact.totalMg === fact.limitMg
      ? s.atLimit
      : s.withinLimit;
  return (
    <>
      <div
        className="dose-track"
        role="img"
        aria-label={`${s.perDay(mg(fact.totalMg))}. ${s.adultLimit(mg(fact.limitMg))}. ${verdict}.`}
      >
        <span className="dose-fill" style={{ width: `${fillPct}%` }} />
        <span className="dose-limit" style={{ left: `${limitPct}%` }} />
      </div>
      <p className="dose-legend">
        <span>{s.adultLimit(mg(fact.limitMg))}</span>
        <strong>{verdict}</strong>
      </p>
    </>
  );
}

export function DoseMeter({ s, fact }: { s: ClashCardStrings; fact: DoseFact }) {
  const daily = fact.kind === 'daily';
  const total = mg(fact.totalMg);
  return (
    <div className={`dose-meter ${daily && fact.isOver ? 'is-over' : ''}`} data-testid="dose-meter">
      <p className="dose-headline">
        <strong className="dose-total">{daily ? s.perDay(total) : s.perCombinedDose(total)}</strong>{' '}
        <span>{daily ? s.fromBoth(fact.ingredient) : s.oneOfEach(fact.ingredient)}</span>
      </p>
      {daily && fact.breakdown && (
        <p className="dose-breakdown" data-testid="dose-breakdown">
          {s.doseBreakdown(fact.breakdown)}
        </p>
      )}
      {daily && <DoseBar s={s} fact={fact} />}
      {!daily && (
        <p className="dose-legend">
          {fact.limitMg !== null && <span>{s.adultLimit(mg(fact.limitMg))}</span>}
          <span>{s.dailyUnknown}</span>
        </p>
      )}
    </div>
  );
}
