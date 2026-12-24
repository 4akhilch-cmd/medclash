import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, DownloadSimple, ShareNetwork, X } from '@phosphor-icons/react';
import type { BrainLoad } from '../brainLoad';
import type { NutrientTotals } from '../nutrientTotals';
import { STRINGS, type Lang } from '../i18n';
import {
  buildShareCardModel,
  canvasToPngBlob,
  renderShareCardToCanvas,
  type ShareCardModel,
} from '../shareCard';
import type { TripleRisk } from '../tripleRisk';
import type { BrandSummary, ClashItem, CountryCode, FoodItem } from '../types';
import '../look/doctor.css';

export interface ShareCardModalProps {
  personName: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  triple: TripleRisk | null;
  brain?: BrainLoad | null;
  nutrients?: NutrientTotals;
  lang: Lang;
  country?: CountryCode;
}

async function waitForShareFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 48px "MC Name"'),
      document.fonts.load('400 32px "MC Head"'),
      document.fonts.load('500 22px "MC Text"'),
      document.fonts.load('700 24px "MC Text"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Fallback to loaded system fonts if FontFaceSet rejects.
  }
}

function useShareCardRender(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  model: ShareCardModel,
  enabled: boolean
): string | null {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas || cancelled) return;
      renderShareCardToCanvas(canvas, model);
      try {
        setPreviewUrl(canvas.toDataURL('image/png'));
      } catch {
        setPreviewUrl(null);
      }
    };
    void waitForShareFonts().then(draw);
    return () => {
      cancelled = true;
    };
  }, [canvasRef, model, enabled]);

  return previewUrl;
}

function useShareActions(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  model: ShareCardModel,
  lang: Lang
) {
  const [copiedPng, setCopiedPng] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const t = STRINGS[lang];

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await canvasToPngBlob(canvas);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = model.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg(t.shareCardDownloaded);
  };

  const handleCopyPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const blob = await canvasToPngBlob(canvas);
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedPng(true);
        setStatusMsg(t.shareCardCopied);
        setTimeout(() => setCopiedPng(false), 2200);
        return;
      }
    } catch {
      // fall through to download
    }
    await handleDownloadPng();
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const blob = await canvasToPngBlob(canvas);
    const file = new File([blob], model.filename, { type: 'image/png' });
    if (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: `MedClash — ${model.personName}`,
          text: `${model.personName}: ${model.majorCount} major, ${model.moderateCount} moderate clashes. ${model.disclaimer}`,
          files: [file],
        });
        return;
      } catch {
        // user cancelled or unsupported
      }
    }
    await handleDownloadPng();
  };

  return { copiedPng, statusMsg, setStatusMsg, handleDownloadPng, handleCopyPng, handleNativeShare };
}

/**
 * Embeddable PNG Share Card panel (used inside DoctorTab and DoctorVisitSheet).
 */
export function ShareCardPanel({
  personName,
  brands,
  foods,
  clashes,
  triple,
  brain = null,
  nutrients,
  lang,
  country = 'in',
}: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const t = STRINGS[lang];
  const dateStr = useMemo(
    () => new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: '2-digit' }),
    []
  );
  const model = useMemo(
    () => buildShareCardModel({ personName, dateStr, brands, foods, clashes, triple, brain, nutrients, lang, country }),
    [personName, dateStr, brands, foods, clashes, triple, brain, nutrients, lang, country]
  );
  const previewUrl = useShareCardRender(canvasRef, model, true);
  const { copiedPng, statusMsg, handleDownloadPng, handleCopyPng, handleNativeShare } = useShareActions(
    canvasRef,
    model,
    lang
  );

  return (
    <div className="share-card-tab-panel" data-testid="share-card-modal">
      <p className="scanner-subtitle">{t.shareCardSubtitle}</p>
      <div className="share-card-preview-wrap">
        <canvas ref={canvasRef} className="share-card-canvas-hidden" aria-hidden="true" />
        {previewUrl && (
          <img
            src={previewUrl}
            alt={`MedClash PNG summary for ${model.personName} (${model.majorCount} major, ${model.moderateCount} moderate clashes)`}
            className="share-card-preview-img"
            data-testid="share-card-preview-img"
          />
        )}
      </div>

      {statusMsg && (
        <p className="share-card-status" role="status">
          {statusMsg}
        </p>
      )}

      <div className="share-card-actions">
        <button
          type="button"
          className="doc-btn doc-btn-primary"
          data-testid="share-card-download-btn"
          onClick={() => void handleDownloadPng()}
        >
          <DownloadSimple size={18} weight="duotone" aria-hidden="true" />
          {t.shareCardDownloadBtn}
        </button>
        <button
          type="button"
          className="doc-btn doc-btn-secondary"
          data-testid="share-card-copy-btn"
          onClick={() => void handleCopyPng()}
        >
          {copiedPng ? (
            <Check size={18} weight="duotone" aria-hidden="true" />
          ) : (
            <Copy size={18} weight="duotone" aria-hidden="true" />
          )}
          {copiedPng ? t.shareCardCopiedBtn : t.shareCardCopyBtn}
        </button>
        <button
          type="button"
          className="doc-btn doc-btn-secondary"
          data-testid="share-card-whatsapp-btn"
          onClick={() => void handleNativeShare()}
        >
          <ShareNetwork size={18} weight="duotone" aria-hidden="true" />
          {t.shareCardWhatsAppBtn}
        </button>
      </div>
    </div>
  );
}

/**
 * Standalone "Share result" button + modal (preserved for backwards compatibility).
 */
export function ShareCardModal(props: ShareCardModalProps) {
  const { personName, brands, foods, clashes, triple, brain = null, nutrients, lang, country = 'in' } = props;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const t = STRINGS[lang];

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const handleClose = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="doctor-sheet-trigger"
        data-testid="share-result-btn"
        disabled={brands.length === 0}
        onClick={() => setOpen(true)}
      >
        <ShareNetwork size={18} weight="duotone" aria-hidden="true" />
        <span>{t.shareResultBtn}</span>
      </button>

      {open && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-card-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="doc-sheet-modal">
            <div className="doc-sheet-toolbar">
              <h2 id="share-card-modal-title" className="doc-paper-title" style={{ color: '#fff', fontSize: 24 }}>
                {t.shareCardTitle}
              </h2>
              <button
                ref={closeBtnRef}
                type="button"
                className="doc-modal-close"
                onClick={handleClose}
                aria-label={t.closeBtn}
              >
                <X size={20} weight="duotone" aria-hidden="true" />
              </button>
            </div>
            <div className="doc-png-wrap">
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
          </div>
        </div>
      )}
    </>
  );
}
