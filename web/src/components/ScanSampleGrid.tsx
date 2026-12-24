// One-tap synthetic sample strips, clearly labelled as sample images (including a glare confirm strip).
import { Image as ImageIcon } from '@phosphor-icons/react';
import type { ScanStrings } from '../i18n/scan';
import { SAMPLE_STRIPS_BY_COUNTRY, type SampleStrip } from '../ocr';
import type { CountryCode } from '../types';

interface ScanSampleGridProps {
  country: CountryCode;
  busy: boolean;
  copy: ScanStrings;
  onSelect: (sample: SampleStrip) => void;
}

export function ScanSampleGrid({ country, busy, copy, onSelect }: ScanSampleGridProps) {
  const samples = SAMPLE_STRIPS_BY_COUNTRY[country];
  return (
    <div className="samples-block">
      <span className="samples-label">
        <ImageIcon size={14} weight="duotone" aria-hidden="true" />
        {copy.samplesHeading}
      </span>
      <div className="scan-samples-grid">
        {samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className={`scan-sample-card${sample.hard ? ' is-hard' : ''}`}
            disabled={busy}
            data-testid={`sample-strip-${sample.id}`}
            onClick={() => onSelect(sample)}
          >
            <img
              src={sample.imageUrl}
              alt={`${sample.label} (${copy.sampleTag})`}
              className="sample-thumb"
            />
            <span className={`scan-sample-tag${sample.hard ? ' is-hard' : ''}`}>
              {sample.hard ? copy.sampleHardTag : copy.sampleTag}
            </span>
            <span className="sample-name">{sample.label}</span>
            <span className="sample-sub">{sample.subtitle}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
