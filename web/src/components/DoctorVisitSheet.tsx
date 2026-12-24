import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ClipboardText,
  Printer,
  ShareNetwork,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { STRINGS } from '../i18n';
import {
  copyWhatsAppSummary,
  DoctorSheetDocument,
  useDoctorSheetDate,
  type DoctorVisitSheetProps,
} from './DoctorSheetDocument';
import { ShareCardPanel } from './ShareCardModal';
import '../look/doctor.css';

export type { DoctorVisitSheetProps };

export function DoctorVisitSheet(props: DoctorVisitSheetProps) {
  const { personName, brands, foods, clashes, swaps, swapRefusal = null, triple = null, brain = null, nutrients, timetable = null, lang, country = 'in' } = props;
  const [open, setOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'sheet' | 'png'>('sheet');
  const [copied, setCopied] = useState(false);
  const t = STRINGS[lang];
  const dateStr = useDoctorSheetDate();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const sheetData = useMemo(
    () => ({ personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, brain, nutrients, timetable, lang, country }),
    [personName, dateStr, brands, foods, clashes, swaps, swapRefusal, triple, brain, nutrients, timetable, lang, country]
  );

  const handleCopyWhatsApp = async () => {
    await copyWhatsAppSummary(sheetData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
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
        <ClipboardText size={18} weight="duotone" aria-hidden="true" />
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
          <div className="doc-sheet-modal" id="doctor-visit-sheet-printable">
            <div className="doc-sheet-toolbar no-print">
              <div className="doc-modal-tabs" role="tablist" aria-label="Share or print view">
                <button
                  type="button"
                  role="tab"
                  aria-selected={modalTab === 'sheet'}
                  data-testid="sheet-tab-doctor"
                  className={`doc-modal-tab ${modalTab === 'sheet' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('sheet')}
                >
                  <ClipboardText size={17} weight="duotone" aria-hidden="true" />
                  <span>{t.sheetTabDoctor}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modalTab === 'png'}
                  data-testid="sheet-tab-png"
                  className={`doc-modal-tab ${modalTab === 'png' ? 'is-active' : ''}`}
                  onClick={() => setModalTab('png')}
                >
                  <ShareNetwork size={17} weight="duotone" aria-hidden="true" />
                  <span>{t.sheetTabPng}</span>
                </button>
              </div>

              <div className="doc-modal-actions">
                {modalTab === 'sheet' && (
                  <>
                    <button
                      type="button"
                      className="doc-modal-action"
                      data-testid="copy-whatsapp-btn"
                      onClick={() => void handleCopyWhatsApp()}
                    >
                      {copied ? (
                        <Check size={17} weight="duotone" aria-hidden="true" />
                      ) : (
                        <WhatsappLogo size={17} weight="duotone" aria-hidden="true" />
                      )}
                      {copied ? t.copiedWhatsAppBtn : t.copyWhatsAppBtn}
                    </button>
                    <button
                      type="button"
                      className="doc-modal-action doc-modal-action-print"
                      data-testid="print-sheet-btn"
                      onClick={() => window.print()}
                    >
                      <Printer size={17} weight="duotone" aria-hidden="true" />
                      {t.printSheetBtn}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  className="doc-modal-close"
                  onClick={() => setOpen(false)}
                  aria-label={t.closeBtn}
                >
                  <X size={20} weight="duotone" aria-hidden="true" />
                </button>
              </div>
            </div>

            {modalTab === 'png' ? (
              <div className="doc-png-wrap">
                <h2 id="doctor-sheet-title" className="sr-only">
                  {t.shareCardTitle}
                </h2>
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
            ) : (
              <DoctorSheetDocument {...props} dateStr={dateStr} titleId="doctor-sheet-title" />
            )}
          </div>
        </div>
      )}
    </>
  );
}
