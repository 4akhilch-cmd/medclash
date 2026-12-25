// Dialog body for the strip scanner: AI photo reading or private on-device read-twice OCR.
import { Camera, ShieldCheck, Sparkle, SpinnerGap, WarningCircle, X } from '@phosphor-icons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { materializePickedBrands } from '../extPick';
import type { Lang } from '../i18n';
import { PHOTO_AI_STRINGS, type PhotoAiStrings } from '../i18n/photoAi';
import type { ScanStrings } from '../i18n/scan';
import type { SampleStrip } from '../ocr';
import { createBrowserStripReader } from '../ocrBrowser';
import type { ScanStage, StripReader } from '../ocrReader';
import { runTwoPassScan, type ScanOutcome } from '../ocrRun';
import type { ScannedMedicine } from '../ocrVerdict';
import { matchPhotoNames, preparePhoto, readPhoto } from '../photoAi';
import type { BrandSummary, CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { PhotoAiResults, type PhotoAiResult } from './PhotoAiResults';
import { ScanAddedBanner, type AddedSummary } from './ScanAddedBanner';
import { ScanCaptureBar } from './ScanCaptureBar';
import { ScanResultsView } from './ScanResultsView';
import { ScanSampleGrid } from './ScanSampleGrid';
import '../styles/scan.css';

type ScanMode = 'ai' | 'device';

interface ScanModalProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  country: CountryCode;
  lang: Lang;
  copy: ScanStrings;
  onAddBrands: (brands: BrandSummary[]) => void;
  onClose: () => void;
}

function initialPicks(medicines: ScannedMedicine[], selectedKeys: string[]): Record<string, BrandSummary | null> {
  const map: Record<string, BrandSummary | null> = {};
  for (const med of medicines) {
    const top = med.options[0];
    map[med.id] = med.state === 'verified' && top && !selectedKeys.includes(top.key) ? top : null;
  }
  return map;
}

function stageProgress(stage: ScanStage, copy: ScanStrings): { pct: number; label: string } {
  if (stage === 'engine') return { pct: 18, label: copy.stageEngine };
  if (stage === 'reading1') return { pct: 48, label: copy.stageReading1 };
  return { pct: 82, label: copy.stageReading2 };
}

function uniqueNewBrands(
  pickedById: Record<string, BrandSummary | null>,
  selectedKeys: string[]
): BrandSummary[] {
  const list = Object.values(pickedById).filter(
    (b): b is BrandSummary => Boolean(b) && !selectedKeys.includes(b!.key)
  );
  return [...new Map(list.map((b) => [b.key, b])).values()];
}

function useOnlineState(onGoOffline?: () => void): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => {
      setOnline(false);
      onGoOffline?.();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [onGoOffline]);
  return online;
}

function ScanModePicker({
  mode,
  online,
  aiCopy,
  onChange,
}: {
  mode: ScanMode;
  online: boolean;
  aiCopy: PhotoAiStrings;
  onChange: (next: ScanMode) => void;
}) {
  return (
    <div className="photo-mode-group" role="radiogroup" aria-label={aiCopy.modeLabel}>
      <label className={`photo-mode-option${mode === 'ai' ? ' is-selected' : ''}${!online ? ' is-disabled' : ''}`}>
        <input
          type="radio"
          name="scan-reader-mode"
          value="ai"
          data-testid="scan-mode-ai"
          checked={mode === 'ai'}
          disabled={!online}
          onChange={() => onChange('ai')}
        />
        <Sparkle size={20} weight="duotone" className="photo-mode-icon" aria-hidden="true" />
        <span className="photo-mode-text">
          <strong>{aiCopy.modeAi}</strong>
          <span>{aiCopy.modeAiHint}</span>
        </span>
      </label>

      <label className={`photo-mode-option${mode === 'device' ? ' is-selected' : ''}`}>
        <input
          type="radio"
          name="scan-reader-mode"
          value="device"
          data-testid="scan-mode-device"
          checked={mode === 'device'}
          onChange={() => onChange('device')}
        />
        <ShieldCheck size={20} weight="duotone" className="photo-mode-icon" aria-hidden="true" />
        <span className="photo-mode-text">
          <strong>{aiCopy.modeDevice}</strong>
          <span>{aiCopy.modeDeviceHint}</span>
        </span>
      </label>
    </div>
  );
}

export function ScanModal({ db, selectedKeys, country, lang, copy, onAddBrands, onClose }: ScanModalProps) {
  const [stage, setStage] = useState<ScanStage | null>(null);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [pickedById, setPickedById] = useState<Record<string, BrandSummary | null>>({});
  const [aiReading, setAiReading] = useState(false);
  const [aiResult, setAiResult] = useState<(PhotoAiResult & { seq: number }) | null>(null);
  const [aiFailedPhoto, setAiFailedPhoto] = useState<string | null>(null);
  const [added, setAdded] = useState<AddedSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const readerRef = useRef<StripReader<string> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const modalRef = useRef<HTMLDivElement | null>(null);

  const cancelPendingAi = useCallback(() => {
    seqRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setAiReading(false);
  }, []);

  const online = useOnlineState(cancelPendingAi);
  const [chosenMode, setChosenMode] = useState<ScanMode>(() => (online ? 'ai' : 'device'));
  const mode: ScanMode = online ? chosenMode : 'device';
  const aiCopy = PHOTO_AI_STRINGS[lang];

  const handleClose = useCallback(() => {
    cancelPendingAi();
    onClose();
  }, [cancelPendingAi, onClose]);

  const handleCloseRef = useRef(handleClose);
  useEffect(() => {
    handleCloseRef.current = handleClose;
  }, [handleClose]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      seqRef.current += 1;
      abortRef.current?.abort();
      abortRef.current = null;
      const active = readerRef.current;
      readerRef.current = null;
      if (active) void active.close();
    };
  }, []);

  const handleModeChange = (next: ScanMode) => {
    if (next === 'ai' && !online) return;
    cancelPendingAi();
    setChosenMode(next);
    setOutcome(null);
    setAiResult(null);
    setPickedById({});
    setErrorMsg(null);
    setAiFailedPhoto(null);
  };

  const runDeviceScan = async (sourceUrl: string) => {
    cancelPendingAi();
    const seq = seqRef.current;
    setErrorMsg(null);
    setAdded(null);
    setOutcome(null);
    setAiResult(null);
    setAiFailedPhoto(null);
    setPickedById({});
    setStage('engine');
    try {
      if (!readerRef.current) readerRef.current = await createBrowserStripReader();
      const result = await runTwoPassScan({ db, reader: readerRef.current, sourceUrl, onStage: setStage });
      if (seq !== seqRef.current) return;
      setOutcome(result);
      setPickedById(initialPicks(result.medicines, selectedKeys));
    } catch (err) {
      if (seq === seqRef.current) setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      if (seq === seqRef.current) setStage(null);
    }
  };

  const runAiScan = async (sourceUrl: string) => {
    cancelPendingAi();
    const seq = seqRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMsg(null);
    setAdded(null);
    setOutcome(null);
    setAiResult(null);
    setAiFailedPhoto(null);
    setPickedById({});
    setAiReading(true);
    try {
      const request = await preparePhoto(sourceUrl, country);
      if (controller.signal.aborted || seq !== seqRef.current) return;
      const res = await readPhoto(request, { signal: controller.signal });
      if (controller.signal.aborted || seq !== seqRef.current) return;
      if (!res.ok) {
        setAiFailedPhoto(sourceUrl);
        return;
      }
      const allBrands = await db.getAllBrands();
      if (controller.signal.aborted || seq !== seqRef.current) return;
      const searchFn = async (q: string, limit = 6) => (await db.searchBrands(q, limit)).results;
      const extSearchFn = (q: string, limit = 8) => db.searchExtBrands(q, limit);
      const lines = await matchPhotoNames(res.reading.medicines, searchFn, allBrands, extSearchFn);
      if (controller.signal.aborted || seq !== seqRef.current) return;
      setAiResult({ seq, photoUrl: sourceUrl, reading: res.reading, lines });
    } catch {
      if (!controller.signal.aborted && seq === seqRef.current) setAiFailedPhoto(sourceUrl);
    } finally {
      if (seq === seqRef.current) {
        abortRef.current = null;
        setAiReading(false);
      }
    }
  };

  const handlePhoto = (sourceUrl: string) => {
    if (mode === 'ai') void runAiScan(sourceUrl);
    else void runDeviceScan(sourceUrl);
  };

  const addPickedBrands = async (toAdd: BrandSummary[]) => {
    const fresh = toAdd.filter((b) => !selectedKeys.includes(b.key));
    const unique = [...new Map(fresh.map((b) => [b.key, b])).values()];
    if (unique.length === 0) return;
    const { added: ready } = await materializePickedBrands(db, unique);
    if (ready.length === 0) {
      onAddBrands(unique);
      return;
    }
    onAddBrands(ready);
    const names = ready.map((b) => b.name).join(', ');
    setOutcome(null);
    setAiResult(null);
    setAiFailedPhoto(null);
    setPickedById({});
    setAdded({ names, checking: true, totalClashes: 0, majorClashes: 0 });
    const nextKeys = [...new Set([...selectedKeys, ...ready.map((b) => b.key)])];
    try {
      const res = await db.checkCabinet(nextKeys, []);
      const major = res.clashes.filter((c) => c.severity === 'major').length;
      setAdded({ names, checking: false, totalClashes: res.clashes.length, majorClashes: major });
    } catch {
      setAdded({ names, checking: false, totalClashes: 0, majorClashes: 0 });
    }
  };

  const handleTypeInstead = () => {
    handleClose();
    requestAnimationFrame(() => document.getElementById('brand-search-input')?.focus());
  };

  const progress = stage ? stageProgress(stage, copy) : null;
  const busy = stage !== null || aiReading;
  const hasDeviceOutcome = Boolean(outcome && stage === null);
  const hasAnyOutcome = hasDeviceOutcome || Boolean(aiResult && !aiReading);

  useEffect(() => {
    if (hasAnyOutcome) modalRef.current?.scrollTo({ top: 0 });
  }, [hasAnyOutcome, outcome, aiResult]);

  return (
    <div
      className="modal-backdrop mc-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="strip-scanner-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div ref={modalRef} className={`scanner-modal mc-modal${hasAnyOutcome ? ' has-outcome' : ''}`}>
        <div className="scanner-modal-header">
          <div>
            {mode === 'device' && (
              <div className="scan-privacy-pill" data-testid="scan-privacy-pill">
                <ShieldCheck size={15} weight="duotone" aria-hidden="true" />
                <span>{copy.privacyBadge}</span>
              </div>
            )}
            <h2 id="strip-scanner-title" className="scanner-title mc-modal-title">
              <Camera size={22} weight="duotone" aria-hidden="true" />
              {copy.modalTitle}
            </h2>
            <p className="scanner-subtitle">{copy.modalSubtitle}</p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={handleClose}
            aria-label={copy.closeLabel}
          >
            <X size={20} weight="duotone" aria-hidden="true" />
          </button>
        </div>

        <ScanModePicker mode={mode} online={online} aiCopy={aiCopy} onChange={handleModeChange} />

        {added && (
          <ScanAddedBanner
            summary={added}
            copy={copy}
            onScanAnother={() => setAdded(null)}
            onDone={handleClose}
          />
        )}

        {errorMsg && <div className="scanner-error">{errorMsg}</div>}

        {aiFailedPhoto && (
          <div className="photo-ai-failed" role="alert" data-testid="photo-ai-failed">
            <p>
              <WarningCircle size={18} weight="duotone" aria-hidden="true" />
              <span>{aiCopy.failed}</span>
            </p>
            <button
              type="button"
              className="scanner-secondary-btn"
              data-testid="photo-ai-fallback-device"
              onClick={() => {
                setChosenMode('device');
                void runDeviceScan(aiFailedPhoto);
              }}
            >
              <ShieldCheck size={17} weight="duotone" aria-hidden="true" />
              <span>{aiCopy.tryDevice}</span>
            </button>
          </div>
        )}

        {aiReading && (
          <div className="scanner-progress-box" role="status" data-testid="photo-ai-reading">
            <div className="scanner-progress-row">
              <SpinnerGap size={18} weight="duotone" className="spin-icon" aria-hidden="true" />
              <span>{aiCopy.reading}</span>
            </div>
          </div>
        )}

        {progress && (
          <div className="scanner-progress-box" role="status">
            <div className="scanner-progress-row">
              <SpinnerGap size={18} weight="duotone" className="spin-icon" aria-hidden="true" />
              <span>{progress.label}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress.pct}%` }} />
            </div>
          </div>
        )}

        {aiResult && !aiReading && (
          <PhotoAiResults
            key={aiResult.seq}
            result={aiResult}
            selectedKeys={selectedKeys}
            db={db}
            lang={lang}
            onAdd={(brands) => void addPickedBrands(brands)}
          />
        )}

        {hasDeviceOutcome && outcome && (
          <ScanResultsView
            outcome={outcome}
            pickedById={pickedById}
            selectedKeys={selectedKeys}
            db={db}
            copy={copy}
            onPick={(id, brand) => setPickedById((prev) => ({ ...prev, [id]: brand }))}
            onConfirmAdd={() => void addPickedBrands(uniqueNewBrands(pickedById, selectedKeys))}
            onTypeInstead={handleTypeInstead}
          />
        )}

        {mode === 'ai' && (
          <p className="photo-ai-consent" data-testid="photo-ai-consent">
            {aiCopy.consent}
          </p>
        )}

        <ScanCaptureBar
          busy={busy}
          copy={copy}
          onImageReady={handlePhoto}
          onError={setErrorMsg}
        />

        <ScanSampleGrid
          country={country}
          busy={busy}
          copy={copy}
          onSelect={(sample: SampleStrip) => handlePhoto(sample.imageUrl)}
        />
      </div>
    </div>
  );
}
