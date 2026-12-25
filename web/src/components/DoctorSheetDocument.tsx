// Shared paper document and WhatsApp copy helper used by both DoctorTab and DoctorVisitSheet.
import { useMemo } from 'react';
import { ShieldWarning } from '@phosphor-icons/react';
import type { BrainLoad } from '../brainLoad';
import type { NutrientTotals } from '../nutrientTotals';
import { NUTRIENT_STRINGS } from '../i18n/nutrients';
import { NutrientTotalsCard } from './NutrientTotalsCard';
import type { SwapRefusal } from '../clinicalSafety';
import { dayScheduleWarnings } from '../dayTotals';
import type { DoseMap } from '../doseOverrides';
import {
  buildDoctorQuestions,
  buildWhatsAppSummary,
  dailyTotalWords,
  doseWords,
  formatPlainPathText,
  type DoctorSheetData,
} from '../doctorSheet';
import { localizeClash, localizePersonName, scheduleSlotLabel, STRINGS, type Lang } from '../i18n';
import { extSourceLabel } from '../i18n/brandsExt';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { foodLabelForCountry, localizeFoodTextForCountry, LOOK_STRINGS } from '../i18n/look';
import { SHARE_CARD_STRINGS } from '../i18n/shareCard';
import { brandAnswerSource } from '../liveFormulary';
import { uncheckedPairs } from '../pairMatrix';
import { ingredientsText } from '../strength';
import { TIMETABLE_SLOTS } from '../timetable';
import type { TripleRisk } from '../tripleRisk';
import type {
  BrandSummary,
  ClashItem,
  CountryCode,
  FoodItem,
  SaferSwapItem,
  TimetableResult,
} from '../types';
import { BrainLoadCard } from './CabinetLoadCard';
import { SourceItem } from './ClashSources';
import { SheetGapsSection } from './SheetGapsSection';
import { TripleRiskCard } from './TripleRiskCard';

export interface DoctorVisitSheetProps {
  personName: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  swaps: SaferSwapItem[];
  swapRefusal?: SwapRefusal | null;
  triple?: TripleRisk | null;
  brain?: BrainLoad | null;
  nutrients?: NutrientTotals;
  timetable?: TimetableResult | null;
  /** Tablets a day by medicine key, as set on the shelf. */
  doses?: DoseMap;
  lang: Lang;
  country?: CountryCode;
}

export function useDoctorSheetDate(): string {
  return useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  }, []);
}

export async function copyWhatsAppSummary(sheetData: DoctorSheetData): Promise<void> {
  const text = buildWhatsAppSummary(sheetData);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

interface DoctorSheetDocumentProps extends DoctorVisitSheetProps {
  dateStr: string;
  titleId?: string;
}

export function DoctorSheetDocument({
  personName,
  brands,
  foods,
  clashes,
  swaps,
  swapRefusal = null,
  triple = null,
  brain = null,
  nutrients,
  timetable = null,
  doses,
  lang,
  country = 'in',
  dateStr,
  titleId,
}: DoctorSheetDocumentProps) {
  const t = STRINGS[lang];
  const sc = SHARE_CARD_STRINGS[lang];
  const cardStrings = CLASH_CARD_STRINGS[lang];
  const ls = LOOK_STRINGS[lang];
  const overCount = nutrients?.over.length ?? 0;
  const displayPerson = personName === 'Custom' ? '' : localizePersonName(personName, lang);

  const sheetData: DoctorSheetData = useMemo(
    () => ({ personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, brain, nutrients, timetable, doses, lang, country }),
    [personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, brain, nutrients, timetable, doses, lang, country]
  );

  const timingNotes = useMemo(
    () => clashes.filter((c) => c.type === 'spacing' || c.type === 'food_interaction' || Boolean(c.spacingAdvice)),
    [clashes]
  );

  const questions = useMemo(() => buildDoctorQuestions(sheetData), [sheetData]);
  const gaps = useMemo(() => uncheckedPairs(brands, clashes, swapRefusal), [brands, clashes, swapRefusal]);

  return (
    <article className="doc-paper">
      <header className="doc-paper-head">
        <div>
          <h2 id={titleId} className="doc-paper-title">
            {sc.docPaperHeading(displayPerson)}
          </h2>
          <p className="doc-paper-date">{dateStr}</p>
        </div>
      </header>

      <table className="doc-med-table">
        <thead>
          <tr>
            <th>{t.sheetColBrand}</th>
            <th>{ls.sheetColDose}</th>
          </tr>
        </thead>
        <tbody>
          {brands.map((b) => (
            <tr key={b.key}>
              <td>
                <strong>{b.name}</strong>
                {b.ingredients.length > 0 && (
                  <span className="doc-med-ing">{ingredientsText(b.ingredients)}</span>
                )}
                {b.extSource ? (
                  <span className="doc-med-source" data-testid="doc-ext-source">
                    {extSourceLabel(b.extSource, lang)}
                  </span>
                ) : brandAnswerSource(b) !== 'graph' ? (
                  <span className="doc-med-source" data-testid="doc-live-source">
                    {FORMULARY_STRINGS[lang].sourcePhrase[brandAnswerSource(b)]}
                  </span>
                ) : null}
              </td>
              <td>{doseWords(doses?.[b.key], lang)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {foods.length > 0 && (
        <p className="doc-foods-line">
          <strong>{t.sheetFoodsHeading}:</strong>{' '}
          {foods.map((f) => foodLabelForCountry(f.key, f.name, lang, country, t.foodLabels)).join(', ')}
        </p>
      )}

      {triple && <TripleRiskCard risk={triple} sourceLabel={t.sourceLabel} lang={lang} />}
      {brain && <BrainLoadCard load={brain} sourceLabel={t.sourceLabel} lang={lang} />}
      {nutrients && <NutrientTotalsCard nutrients={nutrients} lang={lang} />}

      <section className="doc-section">
        <h3 className="doc-section-head">
          {sc.docPleaseCheck} ({clashes.length + overCount})
        </h3>
        {clashes.length === 0 ? (
          <p className="doc-no-clash">{overCount > 0 ? NUTRIENT_STRINGS[lang].noOtherClash : t.sheetNoClashes}</p>
        ) : (
          <div className="doc-clash-list">
            {clashes.map((c) => {
              const loc = localizeClash(c, lang);
              return (
                <div
                  key={c.id}
                  className={`doc-clash-item ${c.severity === 'major' ? 'is-major' : 'is-moderate'}`}
                >
                  <strong className="doc-clash-title">
                    {localizeFoodTextForCountry(loc.title, lang, country)}
                  </strong>
                  <p className="doc-clash-summary">
                    {localizeFoodTextForCountry(loc.summary, lang, country)}
                    {dailyTotalWords(c, lang)}
                  </p>
                  <p className="doc-clash-meta">
                    <strong>{t.sheetPathLabel}:</strong>{' '}
                    {localizeFoodTextForCountry(formatPlainPathText(c.path, lang), lang, country)}
                  </p>
                  <p className="doc-clash-meta">
                    <strong>{t.sourceLabel}</strong> <SourceItem source={c.source} s={cardStrings} />
                    {/^https?:\/\//i.test(c.source) && (
                      <span className="print-only-url" data-testid="sheet-print-url">
                        {' '}
                        ({c.source})
                      </span>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <SheetGapsSection gaps={gaps} lang={lang} />

      {timingNotes.length > 0 && (
        <section className="doc-section" data-testid="sheet-timing-notes">
          <h3 className="doc-section-head">{t.sheetTimingNotesHeading}</h3>
          <ul className="doc-list">
            {timingNotes.map((tn) => (
              <li key={tn.id}>
                <span aria-hidden="true">•</span>
                <span>{localizeFoodTextForCountry(tn.spacingAdvice ?? tn.detail, lang, country)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {timetable && !timetable.empty && (
        <section className="doc-section" data-testid="sheet-daily-schedule">
          <h3 className="doc-section-head">{t.sheetScheduleHeading}</h3>
          {dayScheduleWarnings(timetable, lang, country).map((w) => (
            <p key={w} className="doc-clash-summary">
              <strong>{w}</strong>
            </p>
          ))}
          {!timetable.feasible ? (
            <p className="doc-no-clash">{t.scheduleConflictTitle}</p>
          ) : (
            <table className="doc-med-table">
              <thead>
                <tr>
                  <th>{t.sheetColTime}</th>
                  <th>{t.sheetColMedicines}</th>
                </tr>
              </thead>
              <tbody>
                {TIMETABLE_SLOTS.map((slot) => {
                  const items = timetable.slots[slot.key] ?? [];
                  if (items.length === 0) return null;
                  return (
                    <tr key={slot.key}>
                      <td>
                        <strong>{scheduleSlotLabel(slot.key, lang, country)}</strong>
                      </td>
                      <td>{items.map((x) => x.brandName).join(', ')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      )}

      <section className="doc-section">
        <h3 className="doc-section-head">{t.sheetQuestionsHeading}</h3>
        <ul className="doc-list">
          {questions.map((q, idx) => (
            <li key={idx}>
              <span aria-hidden="true">☐</span>
              <span>{q}</span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="doc-disclaimer">
        <ShieldWarning size={17} weight="duotone" aria-hidden="true" />
        <span>
          <strong>{t.disclaimerStrong}</strong> {t.disclaimerRest}
        </span>
      </footer>
    </article>
  );
}
