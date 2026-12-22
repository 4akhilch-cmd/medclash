import { AlertOctagon, Info } from 'lucide-react';
import { dayTimeLabel, unplacedText, type DayTotal } from '../dayTotals';
import type { Lang } from '../i18n';
import { DAY_SCHEDULE_STRINGS } from '../i18n/daySchedule';
import type { CountryCode, TimetableResult, TimetableSlotKey } from '../types';

const mg = (n: number) => n.toLocaleString('en-US');

/** What this day adds up to, plus any dose the schedule could not show. */
export function DayTotalNotice({ timetable, totals, lang, country = 'in' }: {
  readonly timetable: TimetableResult;
  readonly totals: readonly DayTotal[];
  readonly lang: Lang;
  readonly country?: CountryCode;
}) {
  const s = DAY_SCHEDULE_STRINGS[lang];
  const placements = Object.values(timetable.slots).flat();
  const notes = [
    ...totals.filter((d) => !d.overAt).map((d) => s.withinDetail(d.ingredient, mg(d.totalMg), mg(d.limitMg))),
    ...(timetable.unplacedDoses ?? []).map((u) => unplacedText(u, lang)),
    ...(placements.some((p) => p.dosesPerDay === null) ? [s.noDoses] : []),
  ];
  return (
    <>
      {totals.map((d) => d.overAt && (
        <div key={d.ingredient} className="timetable-conflict-box" role="alert" data-testid="day-over-limit">
          <div className="timetable-conflict-head">
            <AlertOctagon size={18} aria-hidden="true" />
            <h3>{s.overTitle(d.ingredient, dayTimeLabel(d.overAt, lang, country))}</h3>
          </div>
          <p className="day-total-text">{s.overDetail(mg(d.totalMg), mg(d.limitMg))}</p>
        </div>
      ))}
      {notes.map((note) => (
        <p key={note} className="day-total-note">
          <Info size={15} aria-hidden="true" />
          <span>{note}</span>
        </p>
      ))}
    </>
  );
}

/** Running amount of each shared ingredient after one slot, with a bar against the adult limit. */
export function SlotRunningTotal({ slot, totals, lang }: {
  readonly slot: TimetableSlotKey;
  readonly totals: readonly DayTotal[];
  readonly lang: Lang;
}) {
  const s = DAY_SCHEDULE_STRINGS[lang];
  return totals.map((d) => {
    const running = d.runningMg[slot];
    if (running === undefined) return null;
    const over = running > d.limitMg;
    return (
      <div key={d.ingredient} className={`slot-total ${over ? 'is-over' : ''}`} data-testid={`slot-total-${slot}`}>
        <span>{s.soFar(d.ingredient, mg(running))}{over ? `, ${s.overHere}` : ''}</span>
        <progress className="slot-total-bar" value={Math.min(running, d.limitMg)} max={d.limitMg} aria-hidden="true" />
      </div>
    );
  });
}
