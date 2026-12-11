// The "In your cabinet" chip list, with clash-severity colouring and remove buttons.
import { Pill, X } from 'lucide-react';
import type { UiStrings } from '../i18n';
import type { BrandSummary } from '../types';

interface CabinetChipsProps {
  t: UiStrings;
  selectedKeys: string[];
  brandByKey: Map<string, BrandSummary>;
  severityByKey: Map<string, 'major' | 'moderate'>;
  onRemove: (key: string) => void;
}

function ingredientText(brand: BrandSummary | undefined): string | undefined {
  return brand?.ingredients.map((i) => (i.mg ? `${i.name} ${i.mg}mg` : i.name)).join(' + ');
}

export function CabinetChips({ t, selectedKeys, brandByKey, severityByKey, onRemove }: CabinetChipsProps) {
  return (
    <div className="chips-section">
      <div className="chips-header">
        <span className="field-label-plain">
          <Pill size={14} aria-hidden="true" />
          {t.inCabinet(selectedKeys.length)}
        </span>
      </div>

      {selectedKeys.length === 0 ? (
        <p className="empty-chips-hint">{t.emptyCabinetHint}</p>
      ) : (
        <div className="chips-list">
          {selectedKeys.map((key) => {
            const b = brandByKey.get(key);
            const sev = severityByKey.get(key);
            const ingText = ingredientText(b);
            return (
              <div key={key} className={`brand-chip ${sev ? `chip-${sev}` : ''}`}>
                <div className="chip-body">
                  <span className="chip-name">{b?.name ?? key}</span>
                  {ingText && <span className="chip-ings">{ingText}</span>}
                </div>
                <button
                  type="button"
                  className="chip-remove"
                  onClick={() => onRemove(key)}
                  aria-label={`Remove ${b?.name ?? key}`}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
