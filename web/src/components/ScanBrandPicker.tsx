// Inline brand search picker so a caregiver can swap or manually choose a brand in 1 tap.
import { useEffect, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import type { ScanStrings } from '../i18n/scan';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';

interface ScanBrandPickerProps {
  db: MedClashWorkerClient;
  fallbackOptions: BrandSummary[];
  copy: ScanStrings;
  onPick: (brand: BrandSummary) => void;
}

export function ScanBrandPicker({ db, fallbackOptions, copy, onPick }: ScanBrandPickerProps) {
  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState<BrandSummary[]>([]);
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;
    let cancelled = false;
    void db.searchBrands(trimmed, 5).then(({ results: found }) => {
      if (!cancelled) setSearched(found);
    });
    return () => {
      cancelled = true;
    };
  }, [trimmed, db]);

  const results = trimmed ? searched : fallbackOptions;

  return (
    <div className="ocr-correction-panel" data-testid="ocr-correction-panel">
      <div className="ocr-correction-search">
        <MagnifyingGlass size={14} weight="duotone" aria-hidden="true" />
        <input
          type="text"
          className="ocr-correction-input"
          aria-label={copy.searchAriaLabel}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={copy.searchPlaceholder}
        />
      </div>
      {results.length > 0 && (
        <div className="ocr-correction-pills">
          {results.map((alt) => (
            <button
              key={alt.key}
              type="button"
              className="ocr-alt-pill"
              onClick={() => onPick(alt)}
            >
              {alt.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
