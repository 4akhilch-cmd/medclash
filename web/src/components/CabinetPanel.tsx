// Left panel: household tabs, brand search, scanner/assistant, cabinet chips, foods and the export menu.
import { Suspense } from 'react';
import { User } from 'lucide-react';
import type { StorageMode } from '../appTypes';
import type { Lang, UiStrings } from '../i18n';
import type { CabinetState } from '../hooks/useCabinetState';
import type { CaregiverAnswer } from '../caregiverAsk';
import type { MedClashWorkerClient } from '../workerClient';
import { BrandSearch } from './BrandSearch';
import { CabinetChips } from './CabinetChips';
import { DevExportMenu } from './DevExportMenu';
import { FoodToggles } from './FoodToggles';
import { HouseholdTabs } from './HouseholdTabs';
import { LazyCaregiverAskDrawer, LazyStripScanner } from './lazy';
import { LoadingHint } from './LoadingHint';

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

function SearchOrBooting({ db, cabinet, lang, searchSeed }: Pick<CabinetPanelProps, 'db' | 'cabinet' | 'lang' | 'searchSeed'>) {
  if (!db) {
    return (
      <div className="engine-loading-inline" role="status">
        <div className="spinner spinner-sm" aria-hidden="true" />
        <span>Booting Relate WASM knowledge graph locally…</span>
      </div>
    );
  }
  return (
    <BrandSearch
      key={cabinet.country}
      db={db}
      selectedKeys={cabinet.selectedBrandKeys}
      onAddBrand={cabinet.addBrand}
      lang={lang}
      country={cabinet.country}
      externalQuery={searchSeed}
    />
  );
}

function ScannerRow({ t, lang, db, cabinet, actions }: Pick<CabinetPanelProps, 't' | 'lang' | 'db' | 'cabinet' | 'actions'>) {
  if (!db) return <div className="scanner-row" />;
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
        />
      </Suspense>
    </div>
  );
}

export function CabinetPanel(props: CabinetPanelProps) {
  const { t, lang, db, cabinet, storageMode, actions } = props;
  return (
    <section className="cabinet-panel" aria-label="Medicine cabinet builder">
      <div className="panel-card">
        <div className="section-head">
          <h2 className="section-title">
            <User size={17} aria-hidden="true" />
            {t.householdTitle}
          </h2>
          <span className="section-hint">{t.householdHint}</span>
        </div>

        <HouseholdTabs
          t={t}
          people={cabinet.people}
          activePerson={cabinet.activePerson}
          onSelect={cabinet.selectPerson}
        />

        <div className="divider" />

        <SearchOrBooting db={db} cabinet={cabinet} lang={lang} searchSeed={props.searchSeed} />
        <ScannerRow t={t} lang={lang} db={db} cabinet={cabinet} actions={actions} />

        <CabinetChips
          t={t}
          selectedKeys={cabinet.selectedBrandKeys}
          brandByKey={cabinet.brandByKey}
          severityByKey={cabinet.clashingBrandKeys}
          onRemove={cabinet.removeBrand}
        />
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
    </section>
  );
}
