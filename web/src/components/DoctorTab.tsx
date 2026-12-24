// "For the doctor" tab matching v2-4-doctor.png: the printable sheet right on screen with PDF, WhatsApp and PNG actions.
import { useMemo, useState } from 'react';
import {
  Check,
  ClipboardText,
  Image as ImageIcon,
  Printer,
  Stethoscope,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { localizePersonName, STRINGS } from '../i18n';
import { SHARE_CARD_STRINGS } from '../i18n/shareCard';
import {
  copyWhatsAppSummary,
  DoctorSheetDocument,
  useDoctorSheetDate,
  type DoctorVisitSheetProps,
} from './DoctorSheetDocument';
import { ShareCardPanel } from './ShareCardModal';
import '../look/doctor.css';

export type DoctorTabProps = DoctorVisitSheetProps;

export function DoctorTab(props: DoctorTabProps) {
  const { personName, brands, foods, clashes, swaps, swapRefusal = null, triple = null, brain = null, nutrients, timetable = null, doses, lang, country = 'in' } = props;
  const [view, setView] = useState<'paper' | 'picture'>('paper');
  const [copied, setCopied] = useState(false);
  const dateStr = useDoctorSheetDate();
  const t = STRINGS[lang];
  const sc = SHARE_CARD_STRINGS[lang];
  const displayPerson = personName === 'Custom' ? '' : localizePersonName(personName, lang);

  const sheetData = useMemo(
    () => ({ personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, brain, nutrients, timetable, doses, lang, country }),
    [personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, brain, nutrients, timetable, doses, lang, country]
  );

  const handleCopy = async () => {
    await copyWhatsAppSummary(sheetData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  if (brands.length === 0) {
    return (
      <section className="doc-tab" data-testid="doctor-tab" data-lang={lang}>
        <div className="doc-empty">
          <Stethoscope size={36} weight="duotone" aria-hidden="true" />
          <h2>{sc.docTabHeading}</h2>
          <p>{sc.docEmpty}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="doc-tab" data-testid="doctor-tab" data-lang={lang}>
      <div className="doc-layout">
        <div id="doctor-visit-sheet-printable" className={view === 'picture' ? 'doc-paper-print-only' : undefined}>
          {view === 'paper' ? (
            <DoctorSheetDocument {...props} dateStr={dateStr} />
          ) : (
            <>
              <div className="doc-picture-card no-print">
                <ShareCardPanel
                  personName={personName}
                  brands={brands}
                  foods={foods}
                  clashes={clashes}
                  triple={triple}
                  brain={brain}
                  nutrients={nutrients}
                  lang={lang}
                  country={country}
                />
              </div>
              <div className="print-only-sheet" hidden>
                <DoctorSheetDocument {...props} dateStr={dateStr} />
              </div>
            </>
          )}
        </div>

        <aside className="doc-actions-col no-print">
          <h2 className="doc-heading">{sc.docTabHeading}</h2>
          <p className="doc-subtitle">{sc.docTabSubtitle(displayPerson)}</p>

          <div className="doc-btn-stack">
            <button
              type="button"
              className="doc-btn doc-btn-primary"
              data-testid="print-sheet-btn"
              onClick={() => {
                if (view !== 'paper') {
                  setView('paper');
                  setTimeout(() => window.print(), 60);
                } else {
                  window.print();
                }
              }}
            >
              <Printer size={22} weight="duotone" aria-hidden="true" />
              <span>{sc.docPrintBtn}</span>
            </button>

            <button
              type="button"
              className="doc-btn doc-btn-secondary"
              data-testid="copy-whatsapp-btn"
              onClick={() => void handleCopy()}
            >
              {copied ? (
                <Check size={22} weight="duotone" aria-hidden="true" />
              ) : (
                <WhatsappLogo size={22} weight="duotone" aria-hidden="true" />
              )}
              <span>{copied ? t.copiedWhatsAppBtn : sc.docWhatsAppBtn}</span>
            </button>

            <button
              type="button"
              className="doc-btn doc-btn-secondary"
              data-testid="sheet-tab-png"
              aria-pressed={view === 'picture'}
              onClick={() => setView((v) => (v === 'picture' ? 'paper' : 'picture'))}
            >
              <ImageIcon size={22} weight="duotone" aria-hidden="true" />
              <span>{view === 'picture' ? sc.docBackToPageBtn : sc.docPictureBtn}</span>
            </button>
          </div>

          {view === 'picture' && (
            <button
              type="button"
              className="doc-quiet-link"
              data-testid="doctor-sheet-btn"
              onClick={() => setView('paper')}
            >
              <ClipboardText size={18} weight="duotone" aria-hidden="true" />
              <span>{sc.docBackToPageBtn}</span>
            </button>
          )}
        </aside>
      </div>
    </section>
  );
}

export default DoctorTab;
