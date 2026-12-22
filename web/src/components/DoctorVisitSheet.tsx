import { ingredientsText } from '../strength';
import { useEffect, useMemo, useState } from 'react';
import { Check, ClipboardList, Copy, Printer, Share2, ShieldAlert, X } from 'lucide-react';
import type { SwapRefusal } from '../clinicalSafety';
import { buildDoctorQuestions, buildWhatsAppSummary, formatPlainPathText } from '../doctorSheet';
import { localizeClash, localizePersonName, scheduleSlotLabel, STRINGS, type Lang } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { uncheckedPairs } from '../pairMatrix';
import { dayScheduleWarnings } from '../dayTotals';
import { TIMETABLE_SLOTS } from '../timetable';
import type {
  BrandSummary,
  ClashItem,
  CountryCode,
  FoodItem,
  SaferSwapItem,
  TimetableResult,
} from '../types';
import { SourceItem } from './ClashSources';
import { ShareCardPanel } from './ShareCardModal';
import { SheetGapsSection } from './SheetGapsSection';
import type { TripleRisk } from '../tripleRisk';
import { TripleRiskCard } from './TripleRiskCard';

interface DoctorVisitSheetProps {
  personName: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  swapRefusal?: SwapRefusal | null;
  triple?: TripleRisk | null;
  timetable?: TimetableResult | null;
  lang: Lang;
  country?: CountryCode;
}

export function DoctorVisitSheet({
  personName,
  brands,
  foods,
  clashes,
  swaps,
  swapRefusal = null,
  triple = null,
  timetable = null,
  lang,
  country = 'in',
}: DoctorVisitSheetProps) {
  const [open, setOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'sheet' | 'png'>('sheet');
  const [copied, setCopied] = useState(false);
  const t = STRINGS[lang];
  const cardStrings = CLASH_CARD_STRINGS[lang];
  const displayPerson = localizePersonName(personName, lang);

  const dateStr = useMemo(() => {
    const now = new Date();
    return now.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sheetData = useMemo(
    () => ({ personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, timetable, lang, country }),
    [personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, timetable, lang, country]
  );

  const timingNotes = useMemo(
    () =>
      clashes.filter(
        (c) => c.type === 'spacing' || c.type === 'food_interaction' || Boolean(c.spacingAdvice)
      ),
    [clashes]
  );

  const questions = useMemo(() => buildDoctorQuestions(sheetData), [sheetData]);

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppSummary(sheetData);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for restricted clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <>
      <button
        type="button"
        className="doctor-sheet-trigger"
        data-testid="doctor-sheet-btn"
        disabled={brands.length === 0}
        onClick={() => {
          setModalTab('sheet');
          setOpen(true);
        }}
      >
        <ClipboardList size={15} aria-hidden="true" />
        <span>{t.shareDoctorSheetBtn}</span>
      </button>

      {open && (
        <div
          className="modal-backdrop print-sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="doctor-sheet-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="doctor-sheet-modal" id="doctor-visit-sheet-printable">
            <div className="sheet-toolbar no-print">
              <div className="sheet-modal-tabs" role="tablist" aria-label="Share or print view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={modalTab === 'sheet'}
                  data-testid="sheet-tab-doctor"
                  className={`sheet-modal-tab-btn ${modalTab === 'sheet' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('sheet')}
                >
                  <ClipboardList size={14} aria-hidden="true" />
                  <span>{t.sheetTabDoctor}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modalTab === 'png'}
                  data-testid="sheet-tab-png"
                  className={`sheet-modal-tab-btn ${modalTab === 'png' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('png')}
                >
                  <Share2 size={14} aria-hidden="true" />
                  <span>{t.sheetTabPng}</span>
                </button>
              </div>
              <div className="sheet-toolbar-actions">
                {modalTab === 'sheet' && (
                  <>
                    <button
                      type="button"
                      className="sheet-action-btn sheet-copy-btn"
                      data-testid="copy-whatsapp-btn"
                      onClick={() => void handleCopyWhatsApp()}
                    >
                      {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                      {copied ? t.copiedWhatsAppBtn : t.copyWhatsAppBtn}
                    </button>
                    <button
                      type="button"
                      className="sheet-action-btn sheet-print-btn"
                      data-testid="print-sheet-btn"
                      onClick={() => window.print()}
                    >
                      <Printer size={14} aria-hidden="true" />
                      {t.printSheetBtn}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setOpen(false)}
                  aria-label={t.closeBtn}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>

            {modalTab === 'png' ? (
              <div className="sheet-png-wrap">
                <h2 id="doctor-sheet-title" className="sr-only">
                  {t.shareCardTitle}
                </h2>
                <ShareCardPanel
                  personName={personName}
                  brands={brands}
                  foods={foods}
                  clashes={clashes}
                  triple={triple}
                  lang={lang}
                />
              </div>
            ) : (
            <div className="sheet-page">
              <header className="sheet-page-header">
                <div>
                  <h2 id="doctor-sheet-title" className="sheet-page-title">
                    MedClash — {t.doctorSheetTitle}
                  </h2>
                  <p className="sheet-page-sub">{t.doctorSheetSubtitle}</p>
                </div>
                <div className="sheet-meta-box">
                  <div>
                    <strong>{t.sheetPatientLabel}:</strong> {displayPerson}
                  </div>
                  <div>
                    <strong>{t.sheetDateLabel}:</strong> {dateStr}
                  </div>
                </div>
              </header>

              <section className="sheet-section">
                <h3>{t.sheetMedsHeading} ({brands.length})</h3>
                <table className="sheet-table">
                  <thead>
                    <tr>
                      <th>{t.sheetColBrand}</th>
                      <th>{t.sheetColIngredients}</th>
                      <th>{t.sheetColForm}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brands.map((b) => (
                      <tr key={b.key}>
                        <td><strong>{b.name}</strong></td>
                        <td>
                          {ingredientsText(b.ingredients)}
                        </td>
                        <td>{b.form}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {foods.length > 0 && (
                  <p className="sheet-foods-line">
                    <strong>{t.sheetFoodsHeading}:</strong> {foods.map((f) => f.name).join(', ')}
                  </p>
                )}
              </section>

              {triple && <TripleRiskCard risk={triple} sourceLabel={t.sourceLabel} lang={lang} />}

              <section className="sheet-section">
                <h3>{t.sheetClashesHeading} ({clashes.length})</h3>
                {clashes.length === 0 ? (
                  <p className="sheet-no-clash">{t.sheetNoClashes}</p>
                ) : (
                  <div className="sheet-clash-list">
                    {clashes.map((c, idx) => {
                      const loc = localizeClash(c, lang);
                      return (
                        <div
                          key={c.id}
                          className={`sheet-clash-item ${c.severity === 'major' ? 'is-major' : 'is-moderate'}`}
                        >
                          <div className="sheet-clash-head">
                            <span className="sheet-clash-num">#{idx + 1}</span>
                            <span className="sheet-clash-sev">
                              {c.severity === 'major' ? t.majorClashBadge : t.moderateClashBadge}
                            </span>
                            <strong>{loc.title}</strong>
                          </div>
                          <p className="sheet-clash-summary">{loc.summary}</p>
                          <div className="sheet-clash-path">
                            <strong>{t.sheetPathLabel}:</strong>{' '}
                            <span className="sheet-clash-path-text">{formatPlainPathText(c.path, lang)}</span>
                          </div>
                          <div className="sheet-clash-source">
                            <strong>{t.sourceLabel}</strong>{' '}
                            <SourceItem source={c.source} s={cardStrings} />
                            {/^https?:\/\//i.test(c.source) && (
                              <span className="print-only-url" data-testid="sheet-print-url"> ({c.source})</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <SheetGapsSection gaps={uncheckedPairs(brands, clashes, swapRefusal)} lang={lang} />

              {timingNotes.length > 0 && (
                <section className="sheet-section" data-testid="sheet-timing-notes">
                  <h3>{t.sheetTimingNotesHeading}</h3>
                  <ul className="sheet-questions-list">
                    {timingNotes.map((tn) => (
                      <li key={tn.id}>
                        <span>•</span>
                        <span>{tn.spacingAdvice ?? tn.detail}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {timetable && !timetable.empty && (
                <section className="sheet-section" data-testid="sheet-daily-schedule">
                  <h3>{t.sheetScheduleHeading}</h3>
                  {dayScheduleWarnings(timetable, lang, country).map((w) => (
                    <p key={w}><strong>{w}</strong></p>
                  ))}
                  {!timetable.feasible ? (
                    <p className="sheet-no-clash">{t.scheduleConflictTitle}</p>
                  ) : (
                    <table className="sheet-table">
                      <thead>
                        <tr>
                          <th>{t.sheetColTime}</th>
                          <th>{t.sheetColMedicines}</th>
                          <th>{t.sheetColTimingNote}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {TIMETABLE_SLOTS.map((slot) => {
                          const items = timetable.slots[slot.key] ?? [];
                          if (items.length === 0) return null;
                          return (
                            <tr key={slot.key}>
                              <td><strong>{scheduleSlotLabel(slot.key, lang, country)}</strong></td>
                              <td>{items.map((x) => x.brandName).join(', ')}</td>
                              <td>{items[0]?.rules[0]?.rule ?? ''}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </section>
              )}

              <section className="sheet-section">
                <h3>{t.sheetQuestionsHeading}</h3>
                <ul className="sheet-questions-list">
                  {questions.map((q, idx) => (
                    <li key={idx}>
                      <span className="sheet-checkbox" aria-hidden="true">☐</span>
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <footer className="sheet-disclaimer-box">
                <ShieldAlert size={15} aria-hidden="true" />
                <span>
                  <strong>{t.disclaimerStrong}</strong> {t.disclaimerRest}
                </span>
              </footer>
            </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
