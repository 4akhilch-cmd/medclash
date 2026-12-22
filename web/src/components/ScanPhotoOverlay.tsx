// Shows the upright prepared photo with SVG word boxes and matched medicine highlights overlaid.
import type { ScanStrings } from '../i18n/scan';
import type { OcrBox, StripReadings } from '../ocrTypes';
import type { ScannedMedicine } from '../ocrVerdict';
import { primaryBox, type PreparedPhoto } from '../ocrVisual';

interface ScanPhotoOverlayProps {
  visuals: PreparedPhoto;
  strip: StripReadings;
  medicines: ScannedMedicine[];
  copy: ScanStrings;
}

function boxRect(box: OcrBox) {
  return {
    x: box.x0,
    y: box.y0,
    width: Math.max(1, box.x1 - box.x0),
    height: Math.max(1, box.y1 - box.y0),
  };
}

export function ScanPhotoOverlay({ visuals, strip, medicines, copy }: ScanPhotoOverlayProps) {
  const words = strip.readings[0].words.length > 0 ? strip.readings[0].words : strip.readings[1].words;
  const highlights = medicines
    .map((med) => ({ id: med.id, state: med.state, box: primaryBox(med) }))
    .filter((item): item is { id: string; state: ScannedMedicine['state']; box: OcrBox } => Boolean(item.box));

  return (
    <div>
      <div className="scan-photo-frame" data-testid="scan-photo-overlay">
        <div className="scan-photo-stage">
          <img
            src={visuals.dataUrl}
            alt={copy.photoBoxesLegend}
            className="scan-photo-img"
          />
          <svg
            className="scan-photo-svg"
            viewBox={`0 0 ${visuals.width} ${visuals.height}`}
            aria-hidden="true"
          >
            {words.map((w, idx) => (
              <rect key={`w-${idx}`} {...boxRect(w.box)} rx={3} className="scan-box-word" />
            ))}
            {highlights.map((item) => (
              <rect
                key={item.id}
                {...boxRect(item.box)}
                rx={5}
                className={item.state === 'verified' ? 'scan-box-verified' : 'scan-box-confirm'}
              />
            ))}
          </svg>
        </div>
      </div>

      <div className="scan-photo-legend">
        <span className="scan-legend-item">
          <span className="scan-legend-swatch is-verified" aria-hidden="true" />
          {copy.legendVerified}
        </span>
        <span className="scan-legend-item">
          <span className="scan-legend-swatch is-confirm" aria-hidden="true" />
          {copy.legendConfirm}
        </span>
        <span className="scan-legend-item">
          <span className="scan-legend-swatch is-word" aria-hidden="true" />
          {copy.legendWords}
        </span>
      </div>
    </div>
  );
}
