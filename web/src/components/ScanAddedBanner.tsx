// One-line post-add clash summary shown right after scanned medicines enter the cabinet.
import type { ScanStrings } from '../i18n/scan';

export interface AddedSummary {
  names: string;
  checking: boolean;
  totalClashes: number;
  majorClashes: number;
}

interface ScanAddedBannerProps {
  summary: AddedSummary;
  copy: ScanStrings;
  onScanAnother: () => void;
  onDone: () => void;
}

export function ScanAddedBanner({ summary, copy, onScanAnother, onDone }: ScanAddedBannerProps) {
  const hasClash = !summary.checking && summary.totalClashes > 0;
  const line = summary.checking
    ? copy.checkingClashes
    : hasClash
      ? copy.addedClashLine(summary.names, summary.totalClashes, summary.majorClashes)
      : copy.addedNoClashLine(summary.names);

  return (
    <div
      className={`scan-added-banner${hasClash ? ' has-clash' : ''}`}
      role="status"
      data-testid="scan-added-banner"
    >
      <p className="scan-added-line">{line}</p>
      <p className="scan-added-note">{copy.medicalNote}</p>
      <div className="scan-added-actions">
        <button type="button" className="scanner-primary-btn" onClick={onDone}>
          {copy.doneBtn}
        </button>
        <button type="button" className="scanner-secondary-btn" onClick={onScanAnother}>
          {copy.scanAnotherBtn}
        </button>
      </div>
    </div>
  );
}
