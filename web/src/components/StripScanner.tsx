import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type { MedClashWorkerClient } from '../workerClient';
import {
  recognizeStripImage,
  SAMPLE_STRIPS_BY_COUNTRY,
  type OcrBrandMatch,
  type SampleStrip,
} from '../ocr';
import type { BrandSummary, CountryCode } from '../types';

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
  captureTip?: string;
  typeInsteadBtn?: string;
  matchedWordsPrefix?: string;
  changeMatchBtn?: string;
}

export const DEFAULT_SCANNER_STRINGS: StripScannerStrings = {
  scanBtn: 'Scan strip / box',
  modalTitle: 'Scan a medicine strip or box',
  modalSubtitle:
    '100% local in-browser OCR (Tesseract.js) + glare preprocessing + Relate 64-dim trigram vector & generic ingredient search. No photo leaves your device.',
  uploadPhoto: 'Take photo / upload image',
  useWebcam: 'Use laptop webcam',
  capturePhoto: 'Capture & scan',
  stopWebcam: 'Cancel camera',
  trySample: 'Or try a sample strip',
  scanningStatus: 'Reading medicine strip locally…',
  foundHeading: 'Matched brands — tap to confirm or correct',
  noBrandsFound:
    'No matching Indian brand or generic ingredient found in our data. Try a clearer photo or type the brand name.',
  addSelected: 'Add to cabinet',
  alreadyInCabinet: 'In cabinet',
  rawTextToggle: 'Show recognized OCR text',
  webcamError:
    'Could not access webcam. Use "Take photo / upload image" or try a sample strip below.',
  closeLabel: 'Close scanner',
  captureTip:
    'Tip: Lay the strip flat and tilt slightly away from overhead light to avoid silver-foil glare.',
  typeInsteadBtn: 'Type brand name instead',
  matchedWordsPrefix: 'Matched OCR:',
  changeMatchBtn: 'Wrong match? Change',
};

interface StripScannerProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  onAddBrands: (brands: BrandSummary[]) => void;
  strings?: StripScannerStrings;
  country?: CountryCode;
}

export function StripScanner({
  db,
  selectedKeys,
  onAddBrands,
  strings = DEFAULT_SCANNER_STRINGS,
  country = 'in',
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

  // 1-tap match correction state
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [correctionQuery, setCorrectionQuery] = useState('');
  const [correctionOptions, setCorrectionOptions] = useState<BrandSummary[]>([]);

  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const captureTip = strings.captureTip ?? DEFAULT_SCANNER_STRINGS.captureTip!;
  const typeInsteadBtn = strings.typeInsteadBtn ?? DEFAULT_SCANNER_STRINGS.typeInsteadBtn!;
  const matchedWordsPrefix =
    strings.matchedWordsPrefix ?? DEFAULT_SCANNER_STRINGS.matchedWordsPrefix!;
  const changeMatchBtn = strings.changeMatchBtn ?? DEFAULT_SCANNER_STRINGS.changeMatchBtn!;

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
      setEditingIdx(null);
      setCorrectionQuery('');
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

  useEffect(() => {
    if (editingIdx === null) return;
    let cancelled = false;
    const q = correctionQuery.trim();
    if (!q) {
      const current = matches[editingIdx];
      setCorrectionOptions(current?.alternatives ?? []);
      return;
    }
    void db.searchBrands(q, 5).then(({ results }) => {
      if (!cancelled) setCorrectionOptions(results);
    });
    return () => {
      cancelled = true;
    };
  }, [editingIdx, correctionQuery, matches, db]);

  const runOcrPipeline = async (source: string | File | Blob, displayPreview: string) => {
    setBusy(true);
    setErrorMsg(null);
    setHasScanned(false);
    setMatches([]);
    setCheckedKeys([]);
    setEditingIdx(null);
    setCorrectionQuery('');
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

  const handleReplaceMatch = (idx: number, replacement: BrandSummary) => {
    const oldKey = matches[idx]?.brand.key;
    setMatches((prev) =>
      prev.map((m, i) =>
        i === idx
          ? {
              ...m,
              brand: replacement,
              score: 1,
              matchKind: 'brand',
            }
          : m
      )
    );
    setCheckedKeys((prev) => {
      const withoutOld = oldKey ? prev.filter((k) => k !== oldKey) : prev;
      return withoutOld.includes(replacement.key) || selectedKeys.includes(replacement.key)
        ? withoutOld
        : [...withoutOld, replacement.key];
    });
    setEditingIdx(null);
    setCorrectionQuery('');
  };

  const handleTypeInstead = () => {
    setOpen(false);
    requestAnimationFrame(() => {
      const input = document.getElementById('brand-search-input');
      input?.focus();
    });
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

  const lowTextDetected = hasScanned && rawText.replace(/[^A-Za-z0-9]/g, '').length < 10;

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
                  <Camera size={18} aria-hidden="true" />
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
                <X size={18} aria-hidden="true" />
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
                <Upload size={15} aria-hidden="true" />
                {strings.uploadPhoto}
              </button>
              <button
                type="button"
                className="scanner-secondary-btn"
                disabled={busy}
                onClick={cameraActive ? stopCamera : () => void handleStartCamera()}
              >
                <Video size={15} aria-hidden="true" />
                {cameraActive ? strings.stopWebcam : strings.useWebcam}
              </button>
            </div>

            <p className="scanner-capture-tip">{captureTip}</p>

            {cameraActive && (
              <div className="webcam-box">
                <video ref={videoRef} playsInline muted className="webcam-video" />
                <button
                  type="button"
                  className="scanner-primary-btn webcam-capture-btn"
                  onClick={handleCaptureFrame}
                >
                  <Camera size={15} aria-hidden="true" />
                  {strings.capturePhoto}
                </button>
              </div>
            )}

            <div className="samples-block">
              <span className="samples-label">
                <ImageIcon size={13} aria-hidden="true" />
                {strings.trySample}
              </span>
              <div className="samples-grid">
                {SAMPLE_STRIPS_BY_COUNTRY[country].map((sample) => (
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
                  <Loader2 size={15} className="spin-icon" aria-hidden="true" />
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
                  <img
                    src={previewUrl}
                    alt="Scanned strip preview"
                    className="scanner-preview-img"
                  />
                </div>

                {matches.length === 0 || lowTextDetected ? (
                  <div className="scanner-no-match-box">
                    <p className="scanner-no-match">{strings.noBrandsFound}</p>
                    <button
                      type="button"
                      className="scanner-secondary-btn"
                      data-testid="ocr-type-instead-btn"
                      onClick={handleTypeInstead}
                    >
                      <Keyboard size={15} aria-hidden="true" />
                      {typeInsteadBtn}
                    </button>
                  </div>
                ) : (
                  <div className="scanner-matches">
                    <div className="scanner-matches-head">
                      <Sparkles size={14} aria-hidden="true" />
                      <span>{strings.foundHeading}</span>
                    </div>
                    <div className="ocr-match-cards">
                      {matches.map((m, idx) => {
                        const already = selectedKeys.includes(m.brand.key);
                        const checked = checkedKeys.includes(m.brand.key);
                        const pct = Math.round(m.score * 100);
                        const isEditing = editingIdx === idx;
                        return (
                          <div key={`${m.brand.key}-${idx}`} className="ocr-match-card">
                            <div className="ocr-match-row">
                              <button
                                type="button"
                                disabled={already}
                                className={`ocr-found-chip ${checked ? 'is-selected' : ''} ${already ? 'is-existing' : ''}`}
                                data-testid={`ocr-match-${m.brand.key}`}
                                onClick={() => toggleChecked(m.brand.key)}
                              >
                                <span className="ocr-chip-check">
                                  {already || checked ? (
                                    <Check size={13} aria-hidden="true" />
                                  ) : (
                                    <Plus size={13} aria-hidden="true" />
                                  )}
                                </span>
                                <span className="ocr-chip-label">
                                  {m.matchKind === 'ingredient' && m.matchedIngredient ? (
                                    <>
                                      Generic <strong>{m.matchedIngredient}</strong> →{' '}
                                      <strong>{m.brand.name}</strong> ({pct}%)
                                    </>
                                  ) : (
                                    <>
                                      Found: <strong>{m.brand.name}</strong> ({pct}%)
                                    </>
                                  )}
                                </span>
                                {already && (
                                  <span className="ocr-already-tag">
                                    {strings.alreadyInCabinet}
                                  </span>
                                )}
                              </button>

                              <button
                                type="button"
                                className="ocr-change-btn"
                                data-testid={`ocr-change-match-${idx}`}
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingIdx(null);
                                    setCorrectionQuery('');
                                  } else {
                                    setEditingIdx(idx);
                                    setCorrectionQuery('');
                                  }
                                }}
                              >
                                <RefreshCw size={12} aria-hidden="true" />
                                {changeMatchBtn}
                              </button>
                            </div>

                            <div className="ocr-matched-words" data-testid="ocr-matched-words">
                              <span>{matchedWordsPrefix}</span>{' '}
                              <code>&ldquo;{m.matchedText}&rdquo;</code>
                            </div>

                            {isEditing && (
                              <div className="ocr-correction-panel" data-testid="ocr-correction-panel">
                                <div className="ocr-correction-search">
                                  <Search size={13} aria-hidden="true" />
                                  <input
                                    type="text"
                                    className="ocr-correction-input"
                                    aria-label="Search replacement brand"
                                    value={correctionQuery}
                                    onChange={(e) => setCorrectionQuery(e.target.value)}
                                    placeholder="Type brand name to swap in 1 tap…"
                                  />
                                </div>
                                {correctionOptions.length > 0 && (
                                  <div className="ocr-correction-pills">
                                    {correctionOptions.map((alt) => (
                                      <button
                                        key={alt.key}
                                        type="button"
                                        className="ocr-alt-pill"
                                        onClick={() => handleReplaceMatch(idx, alt)}
                                      >
                                        {alt.name}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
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
                        <Plus size={15} aria-hidden="true" />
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
