import { useState } from 'react';
import {
  AlertOctagon,
  CalendarClock,
  Clock,
  Code2,
  ExternalLink,
  GitBranch,
  Pill,
  ShieldAlert,
} from 'lucide-react';
import { computeDayTotals } from '../dayTotals';
import { localizePersonName, scheduleSlotLabel, STRINGS, type Lang } from '../i18n';
import { DAY_SCHEDULE_STRINGS, localizeSampleDose } from '../i18n/daySchedule';
import { TIMETABLE_SLOTS } from '../timetable';
import type { CountryCode, TimetableResult } from '../types';
import { DayTotalNotice, SlotRunningTotal } from './DayTotalNotice';

interface TimetableViewProps {
  timetable: TimetableResult | null;
  lang: Lang;
  country?: CountryCode;
}

/**
 * Graph-generated 5-slot Daily Schedule view backed by `queries/timetable.cypher`.
 * Shows every tablet placement with its verbatim Relate graph path ("Why this time?")
 * and DailyMed citation, or an explicit conflict card when no feasible schedule exists.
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
      <div className="empty-state-card" data-testid="timetable-empty">
        <CalendarClock size={30} className="empty-icon" aria-hidden="true" />
        <h2>{t.tabDailySchedule}</h2>
        <p>{t.scheduleEmpty}</p>
      </div>
    );
  }

  const totals = computeDayTotals(timetable);

  return (
    <div className="timetable-card" data-testid="timetable-view">
      <div className="timetable-disclaimer" role="note">
        <ShieldAlert size={15} aria-hidden="true" />
        <span>{t.scheduleDisclaimer}</span>
      </div>

      <div className="timetable-header">
        <h2 className="section-title">
          <CalendarClock size={17} aria-hidden="true" />
          {t.tabDailySchedule}
          {timetable.person ? `: ${localizePersonName(timetable.person, lang)}` : ''}
        </h2>

        <button
          type="button"
          className="cypher-toggle-btn hood-only"
          onClick={() => setShowCypher((s) => !s)}
          aria-expanded={showCypher}
        >
          <Code2 size={14} aria-hidden="true" />
          {showCypher ? t.hideCypher : t.showCypher}
        </button>
      </div>

      {showCypher && (
        <div className="cypher-drawer timetable-cypher hood-only">
          <div className="cypher-drawer-bar">
            <span className="cypher-file">{timetable.querySource} ({timetable.elapsedMs} ms)</span>
          </div>
          <pre className="cypher-code">{timetable.cypher}</pre>
        </div>
      )}

      {timetable.feasible && <DayTotalNotice timetable={timetable} totals={totals} lang={lang} country={country} />}

      {!timetable.feasible ? (
        <div className="timetable-conflict-box" role="alert" data-testid="timetable-conflict">
          <div className="timetable-conflict-head">
            <AlertOctagon size={18} aria-hidden="true" />
            <h3>{t.scheduleConflictTitle}</h3>
          </div>
          {timetable.message && <p>{timetable.message}</p>}
          <ul className="timetable-conflict-list">
            {timetable.conflicts.map((c, idx) => (
              <li key={idx}>
                <strong>
                  {c.brand} ↔ {c.other} (≥ {c.hours} h)
                </strong>
                : {c.reason}
                <div className="timetable-path-code">
                  <code>{c.path}</code>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ol className="timetable-slots-list">
          {TIMETABLE_SLOTS.map((slot) => {
            const items = timetable.slots[slot.key] ?? [];
            return (
              <li
                key={slot.key}
                className={`timetable-slot-row ${items.length === 0 ? 'is-empty-slot' : ''}`}
                data-testid={`timetable-slot-${slot.key}`}
              >
                <div className="timetable-slot-head">
                  <div className="timetable-slot-time">
                    <Clock size={14} aria-hidden="true" />
                    <span>{scheduleSlotLabel(slot.key, lang, country)}</span>
                  </div>
                  <SlotRunningTotal slot={slot.key} totals={totals} lang={lang} />
                </div>

                <div className="timetable-slot-items">
                  {items.length === 0 ? (
                    <span className="timetable-slot-none">—</span>
                  ) : (
                    items.map((item) => {
                      const pathOpen = !item.repeat && Boolean(openPaths[item.brandKey]);
                      return (
                        <div key={item.brandKey} className="timetable-pill-card">
                          <div className="timetable-pill-top">
                            <div className="timetable-pill-info">
                              <Pill size={14} aria-hidden="true" />
                              <strong>{item.brandName}</strong>
                              {item.ingredients.length > 0 && (
                                <span className="timetable-pill-ings">
                                  ({item.ingredients.join(' + ')})
                                </span>
                              )}
                              {(item.repeat || item.dose) && (
                                <span className="timetable-pill-dose">
                                  {item.repeat ? `${DAY_SCHEDULE_STRINGS[lang].nextDose}${(item.unitsPerTime ?? 1) > 1 ? `: ${item.unitsPerTime}` : ''}` : localizeSampleDose(item.dose!, lang)}
                                </span>
                              )}
                            </div>

                            {!item.repeat && <button
                              type="button"
                              className="timetable-why-btn"
                              aria-expanded={pathOpen}
                              data-testid={`timetable-why-${item.brandKey}`}
                              onClick={() => togglePath(item.brandKey)}
                            >
                              <GitBranch size={12} aria-hidden="true" />
                              {pathOpen ? t.scheduleHideWhyBtn : t.scheduleWhyBtn}
                            </button>}
                          </div>

                          {pathOpen && (
                            <div
                              className="timetable-why-drawer"
                              data-testid={`timetable-path-${item.brandKey}`}
                            >
                              {item.rules.map((r, rIdx) => (
                                <div key={rIdx} className="timetable-rule-entry">
                                  <p className="timetable-rule-text">{r.rule}</p>
                                  <div className="timetable-path-code">
                                    <code>{r.path}</code>
                                  </div>
                                  {r.source && /^https?:\/\//i.test(r.source) && (
                                    <a
                                      href={r.source}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="source-link"
                                    >
                                      {t.sourceLabel} DailyMed / FDA
                                      <ExternalLink size={11} aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
