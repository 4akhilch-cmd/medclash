// Left panel: household tabs, brand search, scanner/assistant, cabinet chips, foods and the export menu.
import { ChevronDown, Pill } from 'lucide-react';
import { Suspense, useEffect, useState } from 'react';
import type { StorageMode } from '../appTypes';
import { getBootPreview } from '../bootPreview';
import type { CaregiverAnswer } from '../caregiverAsk';
import type { CabinetState } from '../hooks/useCabinetState';
import type { Lang, UiStrings } from '../i18n';
import { BOOT_PROGRESS_STRINGS } from '../i18n/bootProgress';
import type { MedClashWorkerClient } from '../workerClient';
import { BrandSearch } from './BrandSearch';
import { CabinetChips } from './CabinetChips';
import { DevExportMenu } from './DevExportMenu';
import { FoodToggles } from './FoodToggles';
import { HouseholdTabs } from './HouseholdTabs';
import { LazyCaregiverAskDrawer, LazyStripScanner } from './lazy';
import { LoadingHint } from './LoadingHint';
import { PasteListDrawer } from './PasteListDrawer';

export interface CabinetPanelActions {
  linkCopied: boolean;
  shareLink: () => void;
  downloadCypher: () => void;
  resetDemo: () => void;
  householdMutated: (personName?: string) => void;
  askCaregiver: (question: string) => Promise<CaregiverAnswer>;
}

interface CabinetPanelProps {
  t: UiStrings;
  lang: Lang;
  db: MedClashWorkerClient | null;
  cabinet: CabinetState;
  storageMode: StorageMode;
  searchSeed: string;
  actions: CabinetPanelActions;
}

const isDesktopViewport = () =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? true
    : window.matchMedia('(min-width: 768px)').matches;

function useCabinetDrawerOpen(forceOpen: boolean): [boolean, (next: boolean) => void] {
  const [open, setOpen] = useState(isDesktopViewport);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setOpen(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return [open || forceOpen, setOpen];
}

function SearchOrBooting({
  db,
  cabinet,
  lang,
  searchSeed,
}: Pick<CabinetPanelProps, 'db' | 'cabinet' | 'lang' | 'searchSeed'>) {
  if (!db) {
    return (
      <div className="engine-loading-inline" role="status">
        <span className="boot-spinner" aria-hidden="true" />
        <span>{BOOT_PROGRESS_STRINGS[lang].searchLoading}</span>
      </div>
    );
  }
  return (
    <>
      <BrandSearch
        key={cabinet.country}
        db={db}
        selectedKeys={cabinet.selectedBrandKeys}
        onAddBrand={cabinet.addBrand}
        lang={lang}
        country={cabinet.country}
        externalQuery={searchSeed}
      />
      <PasteListDrawer
        db={db}
        selectedKeys={cabinet.selectedBrandKeys}
        lang={lang}
        country={cabinet.country}
        onAddBrands={cabinet.addBrands}
      />
    </>
  );
}

function ScannerRow({
  t,
  lang,
  db,
  cabinet,
  actions,
}: Pick<CabinetPanelProps, 't' | 'lang' | 'db' | 'cabinet' | 'actions'>) {
  if (!db) return <div className="scanner-row scanner-row-boot" aria-hidden="true" />;
  return (
    <div className="scanner-row">
      <Suspense fallback={<LoadingHint label="Loading strip scanner" />}>
        <LazyStripScanner
          db={db}
          selectedKeys={cabinet.selectedBrandKeys}
          onAddBrands={cabinet.addBrands}
          strings={t.scanner}
          country={cabinet.country}
        />
      </Suspense>
      <Suspense fallback={<LoadingHint label="Loading caregiver assistant" />}>
        <LazyCaregiverAskDrawer
          onAsk={actions.askCaregiver}
          onHouseholdMutated={actions.householdMutated}
          lang={lang}
          country={cabinet.country}
        />
      </Suspense>
    </div>
  );
}

export function CabinetPanel(props: CabinetPanelProps) {
  const { t, lang, db, cabinet, storageMode, actions } = props;
  const preview = !db ? getBootPreview(cabinet.country) : null;
  const shownPeople = db ? cabinet.people : (preview?.people ?? []);
  const shownPerson = db ? cabinet.activePerson : (preview?.activePerson ?? cabinet.activePerson);
  const shownCount = db ? cabinet.selectedBrandKeys.length : (preview?.brandNames.length ?? 0);
  const forceOpen =
    Boolean(db) &&
    (cabinet.activePerson === 'Custom' ||
      cabinet.selectedBrandKeys.length === 0 ||
      Boolean(props.searchSeed));
  const [drawerOpen, setDrawerOpen] = useCabinetDrawerOpen(forceOpen);

  return (
    <section className="cabinet-panel" aria-label="Medicine cabinet builder">
      <div className="panel-card">
        <h2 className="section-title">{t.householdTitle}</h2>

        <HouseholdTabs
          t={t}
          lang={lang}
          people={shownPeople}
          activePerson={shownPerson}
          onSelect={cabinet.selectPerson}
          disabled={!db}
        />
        <p className="sample-data-note" data-testid="sample-data-note">
          {t.sampleHouseholdNote}
        </p>

        <details
          className="cabinet-edit-disclosure"
          data-testid="cabinet-edit-disclosure"
          open={drawerOpen}
        >
          <summary
            className="cabinet-edit-summary"
            data-testid="cabinet-edit-toggle"
            onClick={(e) => {
              e.preventDefault();
              setDrawerOpen(!drawerOpen);
            }}
          >
            <Pill size={15} aria-hidden="true" />
            <span>{t.editCabinetToggle(shownCount)}</span>
            <ChevronDown size={16} className="disclosure-chevron" aria-hidden="true" />
          </summary>

          <div className="cabinet-edit-body">
            <SearchOrBooting db={db} cabinet={cabinet} lang={lang} searchSeed={props.searchSeed} />
            <ScannerRow t={t} lang={lang} db={db} cabinet={cabinet} actions={actions} />
            <CabinetChips
              t={t}
              lang={lang}
              selectedKeys={cabinet.selectedBrandKeys}
              brandByKey={cabinet.brandByKey}
              severityByKey={cabinet.clashingBrandKeys}
              dosesByKey={cabinet.dosesByKey}
              onChangeDose={cabinet.setBrandDose}
              onRemove={cabinet.removeBrand}
              previewNames={preview?.brandNames}
            />
            <div className="cabinet-extras">
              <FoodToggles
                t={t}
                foods={cabinet.foods}
                selectedKeys={cabinet.selectedFoodKeys}
                onToggle={cabinet.toggleFood}
              />
              <DevExportMenu
                t={t}
                db={db}
                lang={lang}
                activePerson={cabinet.activePerson}
                selectedBrandKeys={cabinet.selectedBrandKeys}
                selectedFoodKeys={cabinet.selectedFoodKeys}
                storageMode={storageMode}
                linkCopied={actions.linkCopied}
                onShare={actions.shareLink}
                onDownloadCypher={actions.downloadCypher}
                onClear={cabinet.clearCabinet}
                onResetDemo={actions.resetDemo}
              />
            </div>
          </div>
        </details>
      </div>
    </section>
  );
}
