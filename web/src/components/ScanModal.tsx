// Dialog body for the read-twice strip scanner: manages the warm OCR reader, results, and clash summary.
import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, ShieldCheck, X } from 'lucide-react';
import type { ScanStrings } from '../i18n/scan';
import type { SampleStrip } from '../ocr';
import { createBrowserStripReader } from '../ocrBrowser';
import type { ScanStage, StripReader } from '../ocrReader';
import { runTwoPassScan, type ScanOutcome } from '../ocrRun';
import type { ScannedMedicine } from '../ocrVerdict';
import type { BrandSummary, CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { ScanAddedBanner, type AddedSummary } from './ScanAddedBanner';
import { ScanCaptureBar } from './ScanCaptureBar';
import { ScanResultsView } from './ScanResultsView';
import { ScanSampleGrid } from './ScanSampleGrid';

interface ScanModalProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  country: CountryCode;
  copy: ScanStrings;
  onAddBrands: (brands: BrandSummary[]) => void;
  onClose: () => void;
}

function initialPicks(medicines: ScannedMedicine[], selectedKeys: string[]): Record<string, BrandSummary | null> {
  const map: Record<string, BrandSummary | null> = {};
  for (const med of medicines) {
    const top = med.options[0];
    // Only Verified medicines start selected; Please confirm items require an explicit tap.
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

export function ScanModal({ db, selectedKeys, country, copy, onAddBrands, onClose }: ScanModalProps) {
  const [stage, setStage] = useState<ScanStage | null>(null);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [pickedById, setPickedById] = useState<Record<string, BrandSummary | null>>({});
  const [added, setAdded] = useState<AddedSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const readerRef = useRef<StripReader<string> | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      const active = readerRef.current;
      readerRef.current = null;
      if (active) void active.close();
    };
  }, [onClose]);

  const runScan = async (sourceUrl: string) => {
    setErrorMsg(null);
    setAdded(null);
    setOutcome(null);
    setPickedById({});
    setStage('engine');
    try {
      if (!readerRef.current) readerRef.current = await createBrowserStripReader();
      const result = await runTwoPassScan({ db, reader: readerRef.current, sourceUrl, onStage: setStage });
      setOutcome(result);
      setPickedById(initialPicks(result.medicines, selectedKeys));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setStage(null);
    }
  };

  const handleConfirmAdd = async () => {
    const toAdd = uniqueNewBrands(pickedById, selectedKeys);
    if (toAdd.length === 0) return;
    onAddBrands(toAdd);
    const names = toAdd.map((b) => b.name).join(', ');
    setOutcome(null);
    setPickedById({});
    setAdded({ names, checking: true, totalClashes: 0, majorClashes: 0 });
    const nextKeys = [...new Set([...selectedKeys, ...toAdd.map((b) => b.key)])];
    try {
      const res = await db.checkCabinet(nextKeys, []);
      const major = res.clashes.filter((c) => c.severity === 'major').length;
      setAdded({ names, checking: false, totalClashes: res.clashes.length, majorClashes: major });
    } catch {
      setAdded({ names, checking: false, totalClashes: 0, majorClashes: 0 });
    }
  };

  const handleTypeInstead = () => {
    onClose();
    requestAnimationFrame(() => document.getElementById('brand-search-input')?.focus());
  };

  const progress = stage ? stageProgress(stage, copy) : null;
  const hasOutcome = Boolean(outcome && stage === null);
  const modalRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (hasOutcome) modalRef.current?.scrollTo({ top: 0 });
  }, [hasOutcome, outcome]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="strip-scanner-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={modalRef} className={`scanner-modal${hasOutcome ? ' has-outcome' : ''}`}>
        <div className="scanner-modal-header">
          <div>
            <div className="scan-privacy-pill" data-testid="scan-privacy-pill">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>{copy.privacyBadge}</span>
            </div>
            <h2 id="strip-scanner-title" className="scanner-title">
              <Camera size={18} aria-hidden="true" />
              {copy.modalTitle}
            </h2>
            <p className="scanner-subtitle">{copy.modalSubtitle}</p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label={copy.closeLabel}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {added && (
          <ScanAddedBanner
            summary={added}
            copy={copy}
            onScanAnother={() => setAdded(null)}
            onDone={onClose}
          />
        )}

        {errorMsg && <div className="scanner-error">{errorMsg}</div>}

        {progress && (
          <div className="scanner-progress-box" role="status">
            <div className="scanner-progress-row">
              <Loader2 size={15} className="spin-icon" aria-hidden="true" />
              <span>{progress.label}</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress.pct}%` }} />
            </div>
          </div>
        )}

        {hasOutcome && outcome && (
          <ScanResultsView
            outcome={outcome}
            pickedById={pickedById}
            selectedKeys={selectedKeys}
            db={db}
            copy={copy}
            onPick={(id, brand) => setPickedById((prev) => ({ ...prev, [id]: brand }))}
            onConfirmAdd={() => void handleConfirmAdd()}
            onTypeInstead={handleTypeInstead}
          />
        )}

        <ScanCaptureBar
          busy={stage !== null}
          copy={copy}
          onImageReady={(url) => void runScan(url)}
          onError={setErrorMsg}
        />

        <ScanSampleGrid
          country={country}
          busy={stage !== null}
          copy={copy}
          onSelect={(sample: SampleStrip) => void runScan(sample.imageUrl)}
        />
      </div>
    </div>
  );
}
