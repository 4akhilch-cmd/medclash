// The "In your cabinet" chip list, with clash-severity colouring, expandable dose steppers, and remove buttons.
import { ingredientsText } from '../strength';
import { ChevronDown, Pill, X } from 'lucide-react';
import { useState } from 'react';
import { MAX_TABLETS_PER_DAY, stepDose, type DoseMap } from '../doseOverrides';
import type { Lang, UiStrings } from '../i18n';
import { DOSE_STEPPER_STRINGS, type DoseStepperStrings } from '../i18n/doseStepper';
import type { BrandSummary } from '../types';
import '../styles/dose-stepper.css';

interface CabinetChipsProps {
  t: UiStrings;
  lang: Lang;
  selectedKeys: string[];
  brandByKey: Map<string, BrandSummary>;
  severityByKey: Map<string, 'major' | 'moderate'>;
  dosesByKey: DoseMap;
  onChangeDose: (key: string, next: number | null) => void;
  onRemove: (key: string) => void;
  previewNames?: readonly string[];
}

function ingredientText(brand: BrandSummary | undefined): string | undefined {
  return brand && ingredientsText(brand.ingredients);
}

function PreviewChipsList({ names }: { names: readonly string[] }) {
  return (
    <div className="chips-list" data-testid="boot-cabinet-preview">
      {names.map((name) => (
        <div key={name} className="brand-chip brand-chip-preview">
          <div className="chip-body">
            <span className="chip-name">{name}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ChipDoseRow({
  brandKey,
  brandName,
  dose,
  ds,
  onChangeDose,
}: {
  brandKey: string;
  brandName: string;
  dose: number | null;
  ds: DoseStepperStrings;
  onChangeDose: (key: string, next: number | null) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <details
      className="chip-dose-details"
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="chip-dose-summary" data-testid={`change-dose-${brandKey}`}>
        <span>{ds.doseSummary(dose)}</span>
        <ChevronDown size={13} className="chip-dose-chevron" aria-hidden="true" />
      </summary>
      {open && (
        <div className="dose-stepper-wrap">
          <div className="dose-stepper" role="group" aria-label={ds.stepperGroup(brandName)}>
            <span className="dose-stepper-label">{ds.tabletsPerDay}</span>
            <div className="dose-stepper-controls">
              <button
                type="button"
                className="dose-step-btn"
                data-testid={`dose-dec-${brandKey}`}
                disabled={dose === null}
                aria-label={ds.decrease(brandName)}
                onClick={() => onChangeDose(brandKey, stepDose(dose, -1))}
              >
                −
              </button>
              <span className="dose-step-value" data-testid={`dose-val-${brandKey}`} aria-live="polite">
                {dose === null ? ds.notSet : String(dose)}
              </span>
              <button
                type="button"
                className="dose-step-btn"
                data-testid={`dose-inc-${brandKey}`}
                disabled={dose !== null && dose >= MAX_TABLETS_PER_DAY}
                aria-label={ds.increase(brandName)}
                onClick={() => onChangeDose(brandKey, stepDose(dose, 1))}
              >
                +
              </button>
            </div>
          </div>
          <p className="dose-stepper-note">{ds.sessionNote}</p>
        </div>
      )}
    </details>
  );
}

export function CabinetChips({
  t,
  lang,
  selectedKeys,
  brandByKey,
  severityByKey,
  dosesByKey,
  onChangeDose,
  onRemove,
  previewNames,
}: CabinetChipsProps) {
  const showPreview = selectedKeys.length === 0 && previewNames && previewNames.length > 0;
  const shownCount = showPreview ? previewNames.length : selectedKeys.length;
  const ds = DOSE_STEPPER_STRINGS[lang];
  return (
    <div className="chips-section">
      <div className="chips-header">
        <span className="field-label-plain">
          <Pill size={14} aria-hidden="true" />
          {t.inCabinet(shownCount)}
        </span>
      </div>

      {showPreview ? (
        <PreviewChipsList names={previewNames} />
      ) : selectedKeys.length === 0 ? (
        <p className="empty-chips-hint">{t.emptyCabinetHint}</p>
      ) : (
        <div className="chips-list">
          {selectedKeys.map((key) => {
            const b = brandByKey.get(key);
            const name = b?.name ?? key;
            const sev = severityByKey.get(key);
            const ingText = ingredientText(b);
            const dose = dosesByKey[key] ?? null;
            return (
              <div key={key} className={`brand-chip has-dose-row ${sev ? `chip-${sev}` : ''}`}>
                <div className="chip-top-row">
                  <div className="chip-body">
                    <span className="chip-name">{name}</span>
                    {ingText && <span className="chip-ings">{ingText}</span>}
                  </div>
                  <button
                    type="button"
                    className="chip-remove"
                    onClick={() => onRemove(key)}
                    aria-label={`Remove ${name}`}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
                <ChipDoseRow
                  brandKey={key}
                  brandName={name}
                  dose={dose}
                  ds={ds}
                  onChangeDose={onChangeDose}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
