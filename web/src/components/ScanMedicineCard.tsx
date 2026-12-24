// Displays one found medicine: Verified (with cropped ink) or Please confirm (top 3 tappable choices).
import { ArrowsClockwise, Check, CheckCircle, Plus, WarningCircle } from '@phosphor-icons/react';
import { useState } from 'react';
import type { ScanStrings } from '../i18n/scan';
import type { ScannedMedicine } from '../ocrVerdict';
import { ingredientsText } from '../strength';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { ScanBrandPicker } from './ScanBrandPicker';

interface ScanMedicineCardProps {
  med: ScannedMedicine;
  cropUrl?: string;
  picked: BrandSummary | null;
  selectedKeys: string[];
  db: MedClashWorkerClient;
  copy: ScanStrings;
  onPick: (brand: BrandSummary | null) => void;
}

function ingredientSummary(brand: BrandSummary): string {
  return ingredientsText(brand.ingredients);
}

function CroppedInk({ cropUrl, label }: { cropUrl?: string; label: string }) {
  if (!cropUrl) return null;
  return (
    <div className="scan-ink-crop-wrap" data-testid="scan-cropped-ink">
      <span className="scan-ink-label">{label}</span>
      <img src={cropUrl} alt={label} className="scan-ink-crop" />
    </div>
  );
}

function VerifiedBody({
  brand,
  picked,
  already,
  cropUrl,
  copy,
  onToggle,
}: {
  brand: BrandSummary;
  picked: boolean;
  already: boolean;
  cropUrl?: string;
  copy: ScanStrings;
  onToggle: () => void;
}) {
  return (
    <div className="scan-ink-pair">
      <CroppedInk cropUrl={cropUrl} label={copy.croppedInkLabel} />
      <div className="scan-med-name-block">
        <button
          type="button"
          disabled={already}
          aria-pressed={picked}
          className={`ocr-found-chip${picked ? ' is-selected' : ''}${already ? ' is-existing' : ''}`}
          data-testid={`ocr-match-${brand.key}`}
          onClick={onToggle}
        >
          <span className="ocr-chip-check">
            {already || picked ? (
              <Check size={14} weight="duotone" aria-hidden="true" />
            ) : (
              <Plus size={14} weight="duotone" aria-hidden="true" />
            )}
          </span>
          <span className="scan-med-name">{brand.name}</span>
          {already && <span className="ocr-already-tag">{copy.alreadyInCabinet}</span>}
        </button>
        <span className="scan-med-meta">{ingredientSummary(brand)}</span>
        <span className="scan-med-meta">{copy.verifiedNote}</span>
      </div>
    </div>
  );
}

function ConfirmChoices({
  options,
  picked,
  selectedKeys,
  copy,
  onPick,
}: {
  options: BrandSummary[];
  picked: BrandSummary | null;
  selectedKeys: string[];
  copy: ScanStrings;
  onPick: (brand: BrandSummary | null) => void;
}) {
  return (
    <div className="scan-confirm-choices" data-testid="scan-confirm-choices">
      {options.slice(0, 3).map((opt) => {
        const already = selectedKeys.includes(opt.key);
        const isPicked = picked?.key === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            disabled={already}
            aria-pressed={isPicked}
            className={`scan-choice-btn${isPicked ? ' is-picked' : ''}`}
            data-testid={`ocr-choice-${opt.key}`}
            onClick={() => onPick(isPicked ? null : opt)}
          >
            <span className="scan-choice-title">
              {isPicked && <Check size={14} weight="duotone" aria-hidden="true" />}
              {opt.name}
            </span>
            <span className="scan-choice-sub">
              {already ? copy.alreadyInCabinet : ingredientSummary(opt)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ScanMedicineCard({
  med,
  cropUrl,
  picked,
  selectedKeys,
  db,
  copy,
  onPick,
}: ScanMedicineCardProps) {
  const [searching, setSearching] = useState(false);
  const [verifiedBrand, setVerifiedBrand] = useState<BrandSummary>(med.options[0]!);
  const isVerified = med.state === 'verified';
  const already = isVerified && selectedKeys.includes(verifiedBrand.key);

  const handleManualPick = (brand: BrandSummary) => {
    if (isVerified) setVerifiedBrand(brand);
    onPick(selectedKeys.includes(brand.key) ? null : brand);
    setSearching(false);
  };

  const customPicked = !isVerified && picked && !med.options.some((o) => o.key === picked.key);

  return (
    <div
      className={`scan-med-card ${isVerified ? 'is-verified' : 'is-confirm'}`}
      data-testid={`scan-med-${med.state}`}
    >
      <div className="scan-med-head">
        <span className={`scan-verdict-badge ${isVerified ? 'is-verified' : 'is-confirm'}`}>
          {isVerified ? (
            <CheckCircle size={15} weight="duotone" aria-hidden="true" />
          ) : (
            <WarningCircle size={15} weight="duotone" aria-hidden="true" />
          )}
          {isVerified ? copy.badgeVerified : copy.badgeConfirm}
        </span>
        <button
          type="button"
          className="ocr-change-btn"
          onClick={() => setSearching((v) => !v)}
        >
          <ArrowsClockwise size={14} weight="duotone" aria-hidden="true" />
          {searching ? copy.hideChangeBtn : isVerified ? copy.changeMatchBtn : copy.otherBrandBtn}
        </button>
      </div>

      {isVerified ? (
        <VerifiedBody
          brand={verifiedBrand}
          picked={picked?.key === verifiedBrand.key}
          already={already}
          cropUrl={cropUrl}
          copy={copy}
          onToggle={() => onPick(picked ? null : verifiedBrand)}
        />
      ) : (
        <>
          <div className="scan-ink-pair">
            <CroppedInk cropUrl={cropUrl} label={copy.croppedInkLabel} />
            <div className="scan-med-name-block">
              <span className="scan-med-meta">
                {med.reason ? copy.reasons[med.reason] : copy.confirmPrompt}
              </span>
              <span className="scan-med-meta">{copy.confirmPrompt}</span>
            </div>
          </div>
          <ConfirmChoices
            options={med.options}
            picked={picked}
            selectedKeys={selectedKeys}
            copy={copy}
            onPick={onPick}
          />
          {customPicked && (
            <span className="scan-med-meta">
              {copy.selectedTag}: <strong>{picked.name}</strong>
            </span>
          )}
        </>
      )}

      {searching && (
        <ScanBrandPicker
          db={db}
          fallbackOptions={med.options}
          copy={copy}
          onPick={handleManualPick}
        />
      )}
    </div>
  );
}
