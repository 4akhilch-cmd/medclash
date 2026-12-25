// The headline number of a double-dose clash, with C's segmented dose strip against the adult daily limit.
import type { DoseFact } from '../doseFacts';
import type { Lang } from '../i18n';
import type { ClashCardStrings } from '../i18n/clashCard';
import { DoseStrip } from './DoseStrip';

const mg = (n: number) => n.toLocaleString('en-US');

interface DoseMeterProps {
  s: ClashCardStrings;
  fact: DoseFact;
  brands?: readonly string[];
  lang?: Lang;
}

export function DoseMeter({ s, fact, brands = [], lang = 'en' }: DoseMeterProps) {
  const daily = fact.kind === 'daily';
  const total = mg(fact.totalMg);
  return (
    <div className={`dose-meter ${daily && fact.isOver ? 'is-over' : ''}`} data-testid="dose-meter">
      <div className="dose-headline-row">
        <p className="dose-headline">
          <strong className="dose-total">{daily ? s.perDay(total) : s.perCombinedDose(total)}</strong>{' '}
          <span>{daily ? s.fromBoth(fact.ingredient) : s.oneOfEach(fact.ingredient)}</span>
        </p>
        {daily && fact.isOver && (
          <span className="mc-dose-over-tag tnum">{s.overLimit(mg(fact.overMg))}</span>
        )}
      </div>
      {daily && fact.breakdown && (
        <p className="dose-breakdown" data-testid="dose-breakdown">
          {s.doseBreakdown(fact.breakdown)}
        </p>
      )}
      {daily ? (
        <DoseStrip fact={fact} brands={brands} lang={lang} />
      ) : (
        <p className="dose-legend">
          {fact.limitMg !== null && <span>{s.adultLimit(mg(fact.limitMg))}</span>}
          <span>{s.dailyUnknown}</span>
        </p>
      )}
    </div>
  );
}
