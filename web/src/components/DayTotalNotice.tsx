import { Info, WarningOctagon } from '@phosphor-icons/react';
import { dayTimeLabel, unplacedText, type DayTotal, type DayTime } from '../dayTotals';
import type { Lang } from '../i18n';
import { DAY_SCHEDULE_STRINGS } from '../i18n/daySchedule';
import type { CountryCode, TimetableResult } from '../types';
import { AnimatedMg } from './AnimatedMg';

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
  const nonOvernight = (timetable.unplacedDoses ?? []).filter((u) => !u.overnight);
  const notes = [
    ...totals.filter((d) => !d.overAt).map((d) => s.withinDetail(d.ingredient, mg(d.totalMg), mg(d.limitMg))),
    ...nonOvernight.map((u) => unplacedText(u, lang)),
    ...(placements.some((p) => p.dosesPerDay === null) ? [s.noDoses] : []),
  ];
  const overList = totals.filter((d) => d.overAt);
  if (overList.length === 0 && notes.length === 0) return null;

  return (
    <div className="day-notices">
      {overList.map((d) => (
        <div key={d.ingredient} className="day-over-alert" role="alert" data-testid="day-over-limit">
          <div className="day-alert-head">
            <WarningOctagon size={22} weight="duotone" aria-hidden="true" />
            <h3>{s.overTitle(d.ingredient, dayTimeLabel(d.overAt!, lang, country))}</h3>
          </div>
          <p className="day-alert-body">{s.overDetail(mg(d.totalMg), mg(d.limitMg))}</p>
        </div>
      ))}
      {notes.map((note) => (
        <p key={note} className="day-note-line">
          <Info size={20} weight="duotone" aria-hidden="true" />
          <span>{note}</span>
        </p>
      ))}
    </div>
  );
}

/** Running amount of each shared ingredient after one slot (or overnight). */
export function SlotRunningTotal({ slot, totals, lang }: {
  readonly slot: DayTime;
  readonly totals: readonly DayTotal[];
  readonly lang: Lang;
}) {
  const s = DAY_SCHEDULE_STRINGS[lang];
  const entries = totals
    .map((d) => {
      const running = slot === 'overnight' ? d.totalMg : d.runningMg[slot];
      return running === undefined ? null : { d, running };
    })
    .filter((x): x is { d: DayTotal; running: number } => x !== null);

  if (entries.length === 0) return null;

  return (
    <div className="day-slot-run">
      {entries.map(({ d, running }) => {
        const over = running > d.limitMg;
        const label = totals.length > 1 ? `${d.ingredient} · ${s.soFarShort}` : s.soFarShort;
        return (
          <div
            key={d.ingredient}
            className={`day-run-entry ${over ? 'is-over' : ''}`}
            data-testid={`slot-total-${slot}`}
          >
            <span className="day-run-label">{label}</span>
            <strong className="day-run-value">
              <AnimatedMg value={running} />
            </strong>
            {over && <span className="day-run-over-tag">{s.overHere}</span>}
          </div>
        );
      })}
    </div>
  );
}
