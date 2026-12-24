// Trigger button and modal host for the on-device read-twice medicine strip scanner.
import { Camera } from '@phosphor-icons/react';
import { useState, useSyncExternalStore } from 'react';
import type { Lang } from '../i18n';
import { LOOK_STRINGS } from '../i18n/look';
import { resolveScanLang, SCAN_STRINGS } from '../i18n/scan';
import type { BrandSummary, CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { ScanModal } from './ScanModal';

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
  modalTitle: SCAN_STRINGS.en.modalTitle,
  modalSubtitle: SCAN_STRINGS.en.modalSubtitle,
  uploadPhoto: SCAN_STRINGS.en.uploadPhoto,
  useWebcam: SCAN_STRINGS.en.useWebcam,
  capturePhoto: SCAN_STRINGS.en.capturePhoto,
  stopWebcam: SCAN_STRINGS.en.stopWebcam,
  trySample: SCAN_STRINGS.en.samplesHeading,
  scanningStatus: SCAN_STRINGS.en.stageReading1,
  foundHeading: SCAN_STRINGS.en.confirmPrompt,
  noBrandsFound: SCAN_STRINGS.en.cantReadBody,
  addSelected: 'Add to cabinet',
  alreadyInCabinet: SCAN_STRINGS.en.alreadyInCabinet,
  rawTextToggle: SCAN_STRINGS.en.rawTextToggle,
  webcamError: SCAN_STRINGS.en.webcamError,
  closeLabel: SCAN_STRINGS.en.closeLabel,
  captureTip: SCAN_STRINGS.en.captureTip,
  typeInsteadBtn: SCAN_STRINGS.en.typeInsteadBtn,
  changeMatchBtn: SCAN_STRINGS.en.changeMatchBtn,
};

interface StripScannerProps {
  db: MedClashWorkerClient;
  selectedKeys: string[];
  onAddBrands: (brands: BrandSummary[]) => void;
  strings?: StripScannerStrings;
  country?: CountryCode;
  lang?: Lang;
}

function subscribeDocLang(onStoreChange: () => void): () => void {
  if (typeof document === 'undefined') return () => {};
  const obs = new MutationObserver(onStoreChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  return () => obs.disconnect();
}

function getDocLang(): Lang {
  return resolveScanLang(typeof document !== 'undefined' ? document.documentElement.lang : 'en');
}

function useActiveScanLang(propLang?: Lang): Lang {
  const docLang = useSyncExternalStore<Lang>(subscribeDocLang, getDocLang, () => 'en');
  return propLang ?? docLang;
}

export function StripScanner({
  db,
  selectedKeys,
  onAddBrands,
  country = 'in',
  lang: propLang,
}: StripScannerProps) {
  const [open, setOpen] = useState(false);
  const activeLang = useActiveScanLang(propLang);
  const copy = SCAN_STRINGS[activeLang];
  const label = LOOK_STRINGS[activeLang].addPhoto;

  return (
    <>
      <button
        type="button"
        className="mc-add-btn"
        aria-label={label}
        onClick={() => setOpen(true)}
        data-testid="scan-strip-btn"
      >
        <Camera size={20} weight="duotone" aria-hidden="true" />
        <span className="mc-add-btn-text">{label}</span>
      </button>

      {open && (
        <ScanModal
          db={db}
          selectedKeys={selectedKeys}
          country={country}
          lang={activeLang}
          copy={copy}
          onAddBrands={onAddBrands}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
