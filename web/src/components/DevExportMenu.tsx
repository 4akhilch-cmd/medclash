// "More options" menu: share link, Cypher download, Cypher playground, clear cabinet, reset demo.
import {
  ArrowCounterClockwise,
  CaretDown,
  Check,
  DownloadSimple,
  Link,
  SlidersHorizontal,
  Trash,
} from '@phosphor-icons/react';
import { SafeSuspense } from './CrashGuard';
import type { StorageMode } from '../appTypes';
import type { Lang, UiStrings } from '../i18n';
import type { MedClashWorkerClient } from '../workerClient';
import { useDismissable } from '../useDismissable';
import { LazyCypherPlaygroundDrawer } from './lazy';
import { LoadingHint } from './LoadingHint';

interface DevExportMenuProps {
  t: UiStrings;
  db: MedClashWorkerClient | null;
  lang: Lang;
  activePerson: string;
  selectedBrandKeys: string[];
  selectedFoodKeys: string[];
  storageMode: StorageMode;
  linkCopied: boolean;
  onShare: () => void;
  onDownloadCypher: () => void;
  onClear: () => void;
  onResetDemo: () => void;
}

export function DevExportMenu(p: DevExportMenuProps) {
  const { t, db } = p;
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>();
  return (
    <details ref={setContainer} className="dev-export-menu" data-testid="dev-export-menu" open={isOpen}>
      <summary {...summaryProps} className="dev-export-summary" data-testid="dev-export-summary">
        <SlidersHorizontal size={15} weight="duotone" aria-hidden="true" />
        <span>{t.devExportMenu}</span>
        <CaretDown size={14} weight="duotone" className="disclosure-chevron" aria-hidden="true" />
      </summary>
      <div className="cabinet-utility-row">
        <button
          type="button"
          className="utility-chip-btn"
          data-testid="share-cabinet-btn"
          disabled={p.selectedBrandKeys.length === 0}
          onClick={p.onShare}
        >
          {p.linkCopied ? (
            <Check size={14} weight="duotone" aria-hidden="true" />
          ) : (
            <Link size={14} weight="duotone" aria-hidden="true" />
          )}
          {p.linkCopied ? t.linkCopied : t.shareCabinetLink}
        </button>
        {p.selectedBrandKeys.length > 0 && (
          <button type="button" className="utility-chip-btn" data-testid="clear-cabinet-btn" onClick={p.onClear}>
            <Trash size={14} weight="duotone" aria-hidden="true" />
            {t.clearAll}
          </button>
        )}
        {p.storageMode === 'opfs' && (
          <button type="button" className="utility-chip-btn" data-testid="reset-demo-btn" onClick={p.onResetDemo}>
            <ArrowCounterClockwise size={14} weight="duotone" aria-hidden="true" />
            {t.resetDemo}
          </button>
        )}
        <h3 className="utility-heading">{t.forDevelopers}</h3>
        <button
          type="button"
          className="utility-chip-btn"
          data-testid="download-cypher-btn"
          disabled={!db}
          onClick={p.onDownloadCypher}
        >
          <DownloadSimple size={14} weight="duotone" aria-hidden="true" />
          {t.downloadCypher}
        </button>
        {db && (
          <SafeSuspense fallback={<LoadingHint label="Loading Cypher playground" />}>
            <LazyCypherPlaygroundDrawer
              db={db}
              selectedBrandKeys={p.selectedBrandKeys}
              selectedFoodKeys={p.selectedFoodKeys}
              activePerson={p.activePerson}
              lang={p.lang}
            />
          </SafeSuspense>
        )}
      </div>
    </details>
  );
}
