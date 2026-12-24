// Renders the scan photo overlay, Verified / Please confirm / Can't read cards, add button, and raw OCR text.
import { Keyboard, Plus, XCircle } from '@phosphor-icons/react';
import { useState } from 'react';
import type { ScanStrings } from '../i18n/scan';
import type { ScanOutcome } from '../ocrRun';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { ScanMedicineCard } from './ScanMedicineCard';
import { ScanPhotoOverlay } from './ScanPhotoOverlay';

interface ScanResultsViewProps {
  outcome: ScanOutcome;
  pickedById: Record<string, BrandSummary | null>;
  selectedKeys: string[];
  db: MedClashWorkerClient;
  copy: ScanStrings;
  onPick: (id: string, brand: BrandSummary | null) => void;
  onConfirmAdd: () => void;
  onTypeInstead: () => void;
}

function collectSelected(pickedById: Record<string, BrandSummary | null>, selectedKeys: string[]): BrandSummary[] {
  const seen = new Set<string>();
  const out: BrandSummary[] = [];
  for (const brand of Object.values(pickedById)) {
    if (!brand || selectedKeys.includes(brand.key) || seen.has(brand.key)) continue;
    seen.add(brand.key);
    out.push(brand);
  }
  return out;
}

export function ScanResultsView({
  outcome,
  pickedById,
  selectedKeys,
  db,
  copy,
  onPick,
  onConfirmAdd,
  onTypeInstead,
}: ScanResultsViewProps) {
  const [showRaw, setShowRaw] = useState(false);
  const { strip, medicines, visuals } = outcome;
  const readyToAdd = collectSelected(pickedById, selectedKeys);
  const hasUnverified = medicines.some((m) => m.state === 'confirm');

  return (
    <div className="scanner-results-box">
      <ScanPhotoOverlay visuals={visuals} strip={strip} medicines={medicines} copy={copy} />

      {medicines.length === 0 ? (
        <div className="scan-cant-read-card" data-testid="scan-cant-read">
          <span className="scan-verdict-badge is-cant-read">
            <XCircle size={15} weight="duotone" aria-hidden="true" />
            {copy.badgeCantRead}
          </span>
          <p className="scanner-no-match">{copy.cantReadBody}</p>
          <button
            type="button"
            className="scanner-secondary-btn"
            data-testid="ocr-type-instead-btn"
            onClick={onTypeInstead}
          >
            <Keyboard size={16} weight="duotone" aria-hidden="true" />
            {copy.typeInsteadBtn}
          </button>
        </div>
      ) : (
        <div className="scanner-matches">
          <div className="ocr-match-cards">
            {medicines.map((med) => (
              <ScanMedicineCard
                key={med.id}
                med={med}
                cropUrl={visuals.crops[med.id]}
                picked={pickedById[med.id] ?? null}
                selectedKeys={selectedKeys}
                db={db}
                copy={copy}
                onPick={(brand) => onPick(med.id, brand)}
              />
            ))}
          </div>

          {hasUnverified && <p className="scan-rule-note">{copy.unverifiedRule}</p>}

          <div className="scanner-confirm-row">
            <button
              type="button"
              className="scanner-confirm-btn"
              disabled={readyToAdd.length === 0}
              data-testid="ocr-confirm-add-btn"
              onClick={onConfirmAdd}
            >
              <Plus size={16} weight="duotone" aria-hidden="true" />
              {copy.addToCabinet(readyToAdd.length)}
            </button>
          </div>
        </div>
      )}

      <div className="ocr-raw-block">
        <button
          type="button"
          className="ocr-raw-toggle"
          onClick={() => setShowRaw((s) => !s)}
        >
          {copy.rawTextToggle}
        </button>
        {showRaw && (
          <pre className="ocr-raw-pre">
            {`${copy.readingLabel(1)}:\n${strip.readings[0].text.trim() || '—'}\n\n${copy.readingLabel(2)}:\n${strip.readings[1].text.trim() || '—'}`}
          </pre>
        )}
      </div>
    </div>
  );
}
