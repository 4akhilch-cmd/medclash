import { useState } from 'react';
import {
  ArrowSquareOut,
  CalendarBlank,
  Code,
  GitBranch,
  ShieldWarning,
  WarningOctagon,
} from '@phosphor-icons/react';
import { computeDayTotals, dayTimeLabel, type DayTime, type DayTotal } from '../dayTotals';
import { localizePersonName, scheduleSlotLabel, STRINGS, type Lang } from '../i18n';
import { DAY_SCHEDULE_STRINGS, localizeSampleDose } from '../i18n/daySchedule';
import { localizeFoodTextForCountry } from '../i18n/look';
import { TIMETABLE_SLOTS } from '../timetable';
import type { CountryCode, TimetablePlacement, TimetableResult, TimetableSlotKey, UnplacedDose } from '../types';
import { DayTotalNotice, SlotRunningTotal } from './DayTotalNotice';
import '../look/day.css';

interface TimetableViewProps {
  timetable: TimetableResult | null;
  lang: Lang;
  country?: CountryCode;
}

const SLOT_IMAGE: Record<DayTime, string> = {
  empty_stomach: '/look/sunrise.png',
  breakfast: '/look/sunrise.png',
  lunch: '/look/sun.png',
  evening: '/look/tea.png',
  bedtime: '/look/moon.png',
  overnight: '/look/moon.png',
};

function splitSlotLabel(full: string): { title: string; time: string } {
  const m = /^([^(]+?)\s*\(([^)]+)\)$/.exec(full.trim());
  if (!m) return { title: full, time: '' };
  return { title: m[1]!.trim(), time: m[2]!.trim() };
}

function spacingNoteFor(item: TimetablePlacement, lang: Lang, country: CountryCode): string | null {
  const spaced = item.rules.find((r) => r.path.includes('SPACE_APART'));
  if (!spaced) return null;
  const sep = spaced.rule.indexOf(': ');
  const raw = sep > 0 ? spaced.rule.slice(0, sep) : spaced.rule;
  return localizeFoodTextForCountry(raw, lang, country);
}

function dayHeadline(
  timetable: TimetableResult,
  totals: readonly DayTotal[],
  lang: Lang,
  country: CountryCode
): { heading: string; note: string } {
  const s = DAY_SCHEDULE_STRINGS[lang];
  const person = timetable.person ? localizePersonName(timetable.person, lang) : null;
  const over = totals.find((d) => d.overAt);

  if (over && over.overAt) {
    const subject = person ?? over.ingredient;
    const slotText = splitSlotLabel(dayTimeLabel(over.overAt, lang, country)).title;
    const heading =
      over.overAt === 'overnight'
        ? s.overHeadingNight(subject)
        : s.overHeadingSlot(subject, slotText);
    return { heading, note: s.addsUpNote(over.ingredient, over.limitMg.toLocaleString('en-US')) };
  }

  return { heading: s.calmHeading(person), note: s.calmNote };
}

function DayMedCard({
  item,
  lang,
  country,
  pathOpen,
  onToggle,
}: {
  item: TimetablePlacement;
  lang: Lang;
  country: CountryCode;
  pathOpen: boolean;
  onToggle: () => void;
}) {
  const t = STRINGS[lang];
  const s = DAY_SCHEDULE_STRINGS[lang];
  const doseText = item.repeat
    ? `${s.nextDose}${(item.unitsPerTime ?? 1) > 1 ? `: ${item.unitsPerTime}` : ''}`
    : item.dose
      ? localizeSampleDose(item.dose, lang)
      : '';
  const reason = spacingNoteFor(item, lang, country);

  return (
    <li className="day-med-card">
      <strong className="day-med-name">{item.brandName}</strong>
      {doseText && <span className="day-med-sub">{doseText}</span>}
      {item.ingredients.length > 0 && (
        <span className="day-med-ings">{item.ingredients.join(' + ')}</span>
      )}
      {reason && <span className="day-med-reason">{reason}</span>}

      {!item.repeat && (
        <button
          type="button"
          className="day-why-btn"
          aria-expanded={pathOpen}
          data-testid={`timetable-why-${item.brandKey}`}
          onClick={onToggle}
        >
          <GitBranch size={15} weight="duotone" aria-hidden="true" />
          {pathOpen ? t.scheduleHideWhyBtn : t.scheduleWhyBtn}
        </button>
      )}

      {pathOpen && (
        <div className="day-why-drawer" data-testid={`timetable-path-${item.brandKey}`}>
          {item.rules.map((r, rIdx) => (
            <div key={rIdx}>
              <p className="day-rule-text">{localizeFoodTextForCountry(r.rule, lang, country)}</p>
              <div className="day-path-code">
                <code>{localizeFoodTextForCountry(r.path, lang, country)}</code>
              </div>
              {r.source && /^https?:\/\//i.test(r.source) && (
                <a
                  href={r.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="day-source-link"
                >
                  {t.sourceLabel} DailyMed / FDA
                  <ArrowSquareOut size={14} weight="duotone" aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

function OvernightColumn({
  doses,
  totals,
  lang,
}: {
  doses: readonly UnplacedDose[];
  totals: readonly DayTotal[];
  lang: Lang;
}) {
  const s = DAY_SCHEDULE_STRINGS[lang];
  const isOver = totals.some((d) => d.overAt !== null && d.totalMg > d.limitMg);
  return (
    <li
      className={`day-slot day-slot-overnight ${isOver ? 'is-over-slot' : ''}`}
      data-testid="timetable-slot-overnight"
    >
      <div className="day-slot-head">
        <img src={SLOT_IMAGE.overnight} alt="" className="day-slot-art" width={58} height={58} />
        <h3 className="day-slot-title">{s.overnight}</h3>
        <span className="day-slot-time">{s.overnightTime}</span>
      </div>
      <ul className="day-slot-items">
        {doses.map((u) => (
          <li key={u.brandName} className="day-med-card">
            <strong className="day-med-name">{u.brandName}</strong>
            <span className="day-med-sub">
              {s.overnightDose(u.brandName, u.count * (u.overnight?.units ?? 1))}
            </span>
          </li>
        ))}
      </ul>
      <SlotRunningTotal slot="overnight" totals={totals} lang={lang} />
    </li>
  );
}

function SlotColumn({
  slotKey,
  items,
  totals,
  lang,
  country,
  openPaths,
  onTogglePath,
}: {
  slotKey: TimetableSlotKey;
  items: readonly TimetablePlacement[];
  totals: readonly DayTotal[];
  lang: Lang;
  country: CountryCode;
  openPaths: Record<string, boolean>;
  onTogglePath: (key: string) => void;
}) {
  const { title, time } = splitSlotLabel(scheduleSlotLabel(slotKey, lang, country));
  const isEmpty = items.length === 0;
  const isOver = totals.some((d) => {
    const run = d.runningMg[slotKey];
    return run !== undefined && run > d.limitMg;
  });

  return (
    <li
      className={`day-slot day-slot-${slotKey} ${isEmpty ? 'is-empty-slot' : ''} ${isOver ? 'is-over-slot' : ''}`}
      data-testid={`timetable-slot-${slotKey}`}
    >
      <div className="day-slot-head">
        <img src={SLOT_IMAGE[slotKey]} alt="" className="day-slot-art" width={58} height={58} />
        <h3 className="day-slot-title">{title}</h3>
        {time && <span className="day-slot-time">{time}</span>}
      </div>

      {isEmpty ? (
        <span className="day-slot-empty-mark" aria-label={DAY_SCHEDULE_STRINGS[lang].emptySlotText}>
          —
        </span>
      ) : (
        <ul className="day-slot-items">
          {items.map((item, idx) => (
            <DayMedCard
              key={`${item.brandKey}-${idx}`}
              item={item}
              lang={lang}
              country={country}
              pathOpen={!item.repeat && Boolean(openPaths[item.brandKey])}
              onToggle={() => onTogglePath(item.brandKey)}
            />
          ))}
        </ul>
      )}

      <SlotRunningTotal slot={slotKey} totals={totals} lang={lang} />
    </li>
  );
}

function ConflictBox({
  timetable,
  lang,
  country,
}: {
  timetable: TimetableResult;
  lang: Lang;
  country: CountryCode;
}) {
  const t = STRINGS[lang];
  return (
    <div className="day-conflict-box" role="alert" data-testid="timetable-conflict">
      <div className="day-alert-head">
        <WarningOctagon size={22} weight="duotone" aria-hidden="true" />
        <h3>{t.scheduleConflictTitle}</h3>
      </div>
      {timetable.message && <p className="day-alert-body">{timetable.message}</p>}
      <ul className="day-conflict-list">
        {timetable.conflicts.map((c, idx) => (
          <li key={idx}>
            <strong>
              {c.brand} / {localizeFoodTextForCountry(c.other, lang, country)} (≥ {c.hours} h)
            </strong>
            : {localizeFoodTextForCountry(c.reason, lang, country)}
            <div className="day-path-code">
              <code>{localizeFoodTextForCountry(c.path, lang, country)}</code>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Graph-generated Day Plan view backed by `queries/timetable.cypher`.
 * Coloured time-of-day columns with Fluent 3D art, running daily totals, and expandable graph paths.
 */
export function TimetableView({ timetable, lang, country = 'in' }: TimetableViewProps) {
  const [openPaths, setOpenPaths] = useState<Record<string, boolean>>({});
  const [showCypher, setShowCypher] = useState(false);
  const t = STRINGS[lang];

  const togglePath = (key: string) => {
    setOpenPaths((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (!timetable || timetable.empty) {
    return (
      <div className="day-empty-card" data-testid="timetable-empty">
        <CalendarBlank size={34} weight="duotone" aria-hidden="true" />
        <h2>{t.tabDailySchedule}</h2>
        <p>{t.scheduleEmpty}</p>
      </div>
    );
  }

  const totals = computeDayTotals(timetable);
  const { heading, note } = dayHeadline(timetable, totals, lang, country);
  const overnightDoses = (timetable.unplacedDoses ?? []).filter((u) => Boolean(u.overnight));

  return (
    <section className="day-view" data-testid="timetable-view" data-lang={lang}>
      <header className="day-head">
        <div className="day-head-main">
          <h2 className="day-title">{heading}</h2>
        </div>
        <div className="day-head-aside">
          <p className="day-head-note">{note}</p>
          <button
            type="button"
            className="day-cypher-btn hood-only"
            onClick={() => setShowCypher((s) => !s)}
            aria-expanded={showCypher}
          >
            <Code size={16} weight="duotone" aria-hidden="true" />
            {showCypher ? t.hideCypher : t.showCypher}
          </button>
        </div>
      </header>

      {showCypher && (
        <div className="day-cypher-drawer hood-only">
          <span>
            {timetable.querySource} ({timetable.elapsedMs} ms)
          </span>
          <pre>{timetable.cypher}</pre>
        </div>
      )}

      {!timetable.feasible ? (
        <ConflictBox timetable={timetable} lang={lang} country={country} />
      ) : (
        <>
          <ol className="day-board">
            {TIMETABLE_SLOTS.map((slot) => (
              <SlotColumn
                key={slot.key}
                slotKey={slot.key}
                items={timetable.slots[slot.key] ?? []}
                totals={totals}
                lang={lang}
                country={country}
                openPaths={openPaths}
                onTogglePath={togglePath}
              />
            ))}
            {overnightDoses.length > 0 && (
              <OvernightColumn doses={overnightDoses} totals={totals} lang={lang} />
            )}
          </ol>

          <DayTotalNotice timetable={timetable} totals={totals} lang={lang} country={country} />
        </>
      )}

      <p className="day-disclaimer" role="note">
        <ShieldWarning size={17} weight="duotone" aria-hidden="true" />
        <span>{t.scheduleDisclaimer}</span>
      </p>
    </section>
  );
}
