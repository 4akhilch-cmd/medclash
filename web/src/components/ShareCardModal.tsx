import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { STRINGS, type Lang } from '../i18n';
import {
  buildShareCardModel,
  canvasToPngBlob,
  renderShareCardToCanvas,
} from '../shareCard';
import type { TripleRisk } from '../tripleRisk';
import type { BrandSummary, ClashItem, FoodItem } from '../types';

export interface ShareCardModalProps {
  personName: string;
  brands: BrandSummary[];
  foods: FoodItem[];
  clashes: ClashItem[];
  triple: TripleRisk | null;
  lang: Lang;
}

/**
 * Embeddable PNG Share Card panel (used inside the unified Share / Doctor Sheet modal).
 */
export function ShareCardPanel({
  personName,
  brands,
  foods,
  clashes,
  triple,
  lang,
}: ShareCardModalProps) {
  const [copiedPng, setCopiedPng] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const t = STRINGS[lang];

  const dateStr = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  }, []);

  const model = useMemo(
    () =>
      buildShareCardModel({
        personName,
        dateStr,
        brands,
        foods,
        clashes,
        triple,
        lang,
      }),
    [personName, dateStr, brands, foods, clashes, triple, lang]
  );

  useEffect(() => {
    if (!canvasRef.current) return;
    renderShareCardToCanvas(canvasRef.current, model);
    try {
      setPreviewUrl(canvasRef.current.toDataURL('image/png'));
    } catch {
      setPreviewUrl(null);
    }
  }, [model]);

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

  return (
    <div className="share-card-tab-panel" data-testid="share-card-modal">
      <p className="scanner-subtitle">{t.shareCardSubtitle}</p>
      <div className="share-card-preview-wrap">
        <canvas
          ref={canvasRef}
          className="share-card-canvas-hidden"
          aria-hidden="true"
        />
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
          className="scanner-primary-btn"
          data-testid="share-card-download-btn"
          onClick={() => void handleDownloadPng()}
        >
          <Download size={15} aria-hidden="true" />
          {t.shareCardDownloadBtn}
        </button>
        <button
          type="button"
          className="scanner-secondary-btn"
          data-testid="share-card-copy-btn"
          onClick={() => void handleCopyPng()}
        >
          {copiedPng ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <Copy size={15} aria-hidden="true" />
          )}
          {copiedPng ? t.shareCardCopiedBtn : t.shareCardCopyBtn}
        </button>
        <button
          type="button"
          className="scanner-secondary-btn"
          data-testid="share-card-whatsapp-btn"
          onClick={() => void handleNativeShare()}
        >
          <Share2 size={15} aria-hidden="true" />
          {t.shareCardWhatsAppBtn}
        </button>
      </div>
    </div>
  );
}

/**
 * "Share result" button + modal that renders a clean PNG summary card in-browser
 * (household, clashes, paths, medical disclaimer) ready for WhatsApp.
 */
export function ShareCardModal({
  personName,
  brands,
  foods,
  clashes,
  triple,
  lang,
}: ShareCardModalProps) {
  const [open, setOpen] = useState(false);
  const [copiedPng, setCopiedPng] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const t = STRINGS[lang];

  const dateStr = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  }, []);

  const model = useMemo(
    () =>
      buildShareCardModel({
        personName,
        dateStr,
        brands,
        foods,
        clashes,
        triple,
        lang,
      }),
    [personName, dateStr, brands, foods, clashes, triple, lang]
  );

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

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderShareCardToCanvas(canvasRef.current, model);
    try {
      setPreviewUrl(canvasRef.current.toDataURL('image/png'));
    } catch {
      setPreviewUrl(null);
    }
  }, [open, model]);

  const handleClose = () => {
    setOpen(false);
    setStatusMsg(null);
    triggerRef.current?.focus();
  };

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

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="share-card-trigger"
        data-testid="share-result-btn"
        disabled={brands.length === 0}
        onClick={() => setOpen(true)}
      >
        <Share2 size={15} aria-hidden="true" />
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
          <div className="share-card-modal" data-testid="share-card-modal">
            <div className="scanner-modal-header">
              <div>
                <h2 id="share-card-modal-title" className="scanner-title">
                  <Share2 size={18} aria-hidden="true" />
                  {t.shareCardTitle}
                </h2>
                <p className="scanner-subtitle">{t.shareCardSubtitle}</p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="modal-close-btn"
                onClick={handleClose}
                aria-label={t.closeBtn}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="share-card-preview-wrap">
              <canvas
                ref={canvasRef}
                className="share-card-canvas-hidden"
                aria-hidden="true"
              />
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
                className="scanner-primary-btn"
                data-testid="share-card-download-btn"
                onClick={() => void handleDownloadPng()}
              >
                <Download size={15} aria-hidden="true" />
                {t.shareCardDownloadBtn}
              </button>
              <button
                type="button"
                className="scanner-secondary-btn"
                data-testid="share-card-copy-btn"
                onClick={() => void handleCopyPng()}
              >
                {copiedPng ? (
                  <Check size={15} aria-hidden="true" />
                ) : (
                  <Copy size={15} aria-hidden="true" />
                )}
                {copiedPng ? t.shareCardCopiedBtn : t.shareCardCopyBtn}
              </button>
              <button
                type="button"
                className="scanner-secondary-btn"
                data-testid="share-card-whatsapp-btn"
                onClick={() => void handleNativeShare()}
              >
                <Share2 size={15} aria-hidden="true" />
                {t.shareCardWhatsAppBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
