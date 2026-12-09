import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { MedClashWorkerClient } from '../workerClient';
import {
  recognizeStripImage,
  SAMPLE_STRIPS,
  type OcrBrandMatch,
  type SampleStrip,
} from '../ocr';
import type { BrandSummary } from '../types';

export interface StripScannerStrings {
  scanBtn: string;
  modalTitle: string;
  modalSubtitle: string;
  uploadPhoto: string;
  useWebcam: string;
  capturePhoto: string;
  stopWebcam: string;
  trySample: string;
  scanningStatus: string;
  foundHeading: string;
  noBrandsFound: string;
  addSelected: string;
  alreadyInCabinet: string;
  rawTextToggle: string;
  webcamError: string;
  closeLabel: string;
}

export const DEFAULT_SCANNER_STRINGS: StripScannerStrings = {
  scanBtn: 'Scan strip / box',
  modalTitle: 'Scan a medicine strip or box',
  modalSubtitle:
    '100% local in-browser OCR (Tesseract.js) + Relate 64-dim trigram vector search. No photo leaves your device.',
  uploadPhoto: 'Take photo / upload image',
  useWebcam: 'Use laptop webcam',
  capturePhoto: 'Capture & scan',
  stopWebcam: 'Cancel camera',
  trySample: 'Or try a sample strip',
  scanningStatus: 'Reading medicine strip locally…',
  foundHeading: 'Matched brands — tap to confirm',
  noBrandsFound: 'No matching Indian brand found in our data. Try a clearer photo or search by name.',
  addSelected: 'Add to cabinet',
  alreadyInCabinet: 'In cabinet',
  rawTextToggle: 'Show recognized OCR text',
  webcamError: 'Could not access webcam. Use "Take photo / upload image" or try a sample strip below.',
  closeLabel: 'Close scanner',
};

interface StripScannerProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  onAddBrands: (brands: BrandSummary[]) => void;
  strings?: StripScannerStrings;
}

export function StripScanner({
  db,
  selectedKeys,
  onAddBrands,
  strings = DEFAULT_SCANNER_STRINGS,
}: StripScannerProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rawText, setRawText] = useState('');
  const [showRawText, setShowRawText] = useState(false);
  const [matches, setMatches] = useState<OcrBrandMatch[]>([]);
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasScanned, setHasScanned] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
    }
    return () => stopCamera();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const runOcrPipeline = async (source: string | File | Blob, displayPreview: string) => {
    setBusy(true);
    setErrorMsg(null);
    setHasScanned(false);
    setMatches([]);
    setCheckedKeys([]);
    setRawText('');
    setProgress(5);
    setStatusText(strings.scanningStatus);
    setPreviewUrl(displayPreview);

    try {
      const text = await recognizeStripImage(source, {
        langPath: '/tessdata',
        onProgress: (pct, st) => {
          setProgress(Math.max(5, pct));
          setStatusText(`${strings.scanningStatus} (${st} ${pct}%)`);
        },
      });
      setRawText(text.trim());
      const found = await db.extractOcrBrands(text, 5);
      setMatches(found);
      const topMatch = found.find((m) => !selectedKeys.includes(m.brand.key));
      setCheckedKeys(topMatch ? [topMatch.brand.key] : []);
      setHasScanned(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress(100);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const objectUrl = URL.createObjectURL(file);
    void runOcrPipeline(file, objectUrl);
    e.target.value = '';
  };

  const handleSampleClick = (sample: SampleStrip) => {
    stopCamera();
    void runOcrPipeline(sample.imageUrl, sample.imageUrl);
  };

  const handleStartCamera = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(strings.webcamError);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setErrorMsg(strings.webcamError);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    stopCamera();
    void runOcrPipeline(dataUrl, dataUrl);
  };

  const toggleChecked = (key: string) => {
    setCheckedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleConfirmAdd = () => {
    const toAdd = matches
      .filter((m) => checkedKeys.includes(m.brand.key))
      .map((m) => m.brand);
    if (toAdd.length > 0) {
      onAddBrands(toAdd);
    }
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className="scan-strip-trigger"
        onClick={() => setOpen(true)}
        data-testid="scan-strip-btn"
      >
        <Camera size={15} aria-hidden="true" />
        <span>{strings.scanBtn}</span>
      </button>

      {open && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="strip-scanner-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="scanner-modal">
            <div className="scanner-modal-header">
              <div>
                <h2 id="strip-scanner-title" className="scanner-title">
                  <Camera size={18} />
                  {strings.modalTitle}
                </h2>
                <p className="scanner-subtitle">{strings.modalSubtitle}</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setOpen(false)}
                aria-label={strings.closeLabel}
              >
                <X size={18} />
              </button>
            </div>

            <div className="scanner-actions-row">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                aria-label={strings.uploadPhoto}
                className="sr-only-input"
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="scanner-primary-btn"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={15} />
                {strings.uploadPhoto}
              </button>
              <button
                type="button"
                className="scanner-secondary-btn"
                disabled={busy}
                onClick={cameraActive ? stopCamera : () => void handleStartCamera()}
              >
                <Video size={15} />
                {cameraActive ? strings.stopWebcam : strings.useWebcam}
              </button>
            </div>

            {cameraActive && (
              <div className="webcam-box">
                <video ref={videoRef} playsInline muted className="webcam-video" />
                <button
                  type="button"
                  className="scanner-primary-btn webcam-capture-btn"
                  onClick={handleCaptureFrame}
                >
                  <Camera size={15} />
                  {strings.capturePhoto}
                </button>
              </div>
            )}

            <div className="samples-block">
              <span className="samples-label">
                <ImageIcon size={13} />
                {strings.trySample}
              </span>
              <div className="samples-grid">
                {SAMPLE_STRIPS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    className="sample-card"
                    disabled={busy}
                    data-testid={`sample-strip-${sample.id}`}
                    onClick={() => handleSampleClick(sample)}
                  >
                    <img
                      src={sample.imageUrl}
                      alt={sample.label}
                      className="sample-thumb"
                    />
                    <span className="sample-name">{sample.label}</span>
                    <span className="sample-sub">{sample.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && <div className="scanner-error">{errorMsg}</div>}

            {busy && (
              <div className="scanner-progress-box">
                <div className="scanner-progress-row">
                  <Loader2 size={15} className="spin-icon" />
                  <span>{statusText}</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            {previewUrl && !busy && hasScanned && (
              <div className="scanner-results-box">
                <div className="scanner-preview-strip">
                  <img src={previewUrl} alt="Scanned strip preview" className="scanner-preview-img" />
                </div>

                {matches.length === 0 ? (
                  <p className="scanner-no-match">{strings.noBrandsFound}</p>
                ) : (
                  <div className="scanner-matches">
                    <div className="scanner-matches-head">
                      <Sparkles size={14} />
                      <span>{strings.foundHeading}</span>
                    </div>
                    <div className="ocr-chips-list">
                      {matches.map((m) => {
                        const already = selectedKeys.includes(m.brand.key);
                        const checked = checkedKeys.includes(m.brand.key);
                        const pct = Math.round(m.score * 100);
                        return (
                          <button
                            key={m.brand.key}
                            type="button"
                            disabled={already}
                            className={`ocr-found-chip ${checked ? 'is-selected' : ''} ${already ? 'is-existing' : ''}`}
                            data-testid={`ocr-match-${m.brand.key}`}
                            onClick={() => toggleChecked(m.brand.key)}
                          >
                            <span className="ocr-chip-check">
                              {already || checked ? <Check size={13} /> : <Plus size={13} />}
                            </span>
                            <span className="ocr-chip-label">
                              Found: <strong>{m.brand.name}</strong> ({pct}%)
                            </span>
                            {already && (
                              <span className="ocr-already-tag">{strings.alreadyInCabinet}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="scanner-confirm-row">
                      <button
                        type="button"
                        className="scanner-confirm-btn"
                        disabled={checkedKeys.length === 0}
                        data-testid="ocr-confirm-add-btn"
                        onClick={handleConfirmAdd}
                      >
                        <Plus size={15} />
                        {strings.addSelected} ({checkedKeys.length})
                      </button>
                    </div>
                  </div>
                )}

                {rawText && (
                  <div className="ocr-raw-block">
                    <button
                      type="button"
                      className="ocr-raw-toggle"
                      onClick={() => setShowRawText((s) => !s)}
                    >
                      {strings.rawTextToggle}
                    </button>
                    {showRawText && <pre className="ocr-raw-pre">{rawText}</pre>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
