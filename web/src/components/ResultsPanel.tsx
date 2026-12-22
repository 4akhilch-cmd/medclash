// Right panel: results tabs and the clash / schedule / graph-explorer views (heavy views are lazy).
import { lazy, Suspense, type ReactNode } from 'react';
import type { ResultsTab } from '../appTypes';
import type { BootStage } from '../bootPreview';
import type { CabinetState } from '../hooks/useCabinetState';
import type { Lang, UiStrings } from '../i18n';
import { MAP_STRINGS } from '../i18n/medicineMap';
import { BOOT_PROGRESS_STRINGS } from '../i18n/bootProgress';
import { READ_ALOUD_STRINGS } from '../i18n/readAloud';
import { buildScheduleSpeechText } from '../readAloud';
import type { MedClashWorkerClient } from '../workerClient';
import { ClashResults } from './ClashResults';
import { DoctorVisitSheet } from './DoctorVisitSheet';
import { ReadAloudButton } from './ReadAloudButton';
import { ResultsSummaryBar } from './ResultsSummaryBar';
import { ResultsTabs } from './ResultsTabs';
import { SecondOpinionPanel } from './SecondOpinionPanel';
import { SwapDiffBanner } from './SwapDiffBanner';

const GraphExplorer = lazy(() => import('./GraphExplorer'));
const TimetableView = lazy(() =>
  import('./TimetableView').then((m) => ({ default: m.TimetableView }))
);
const WhyGraphCompare = lazy(() =>
  import('./WhyGraphCompare').then((m) => ({ default: m.WhyGraphCompare }))
);

interface ResultsPanelProps {
  t: UiStrings;
  lang: Lang;
  db: MedClashWorkerClient | null;
  bootStage: BootStage;
  switchingCountry?: boolean;
  cabinet: CabinetState;
  activeTab: ResultsTab;
  showWhyGraph: boolean;
  judgeMode?: boolean;
  tourAskNonce?: number;
  onSelectTab: (tab: ResultsTab) => void;
  onToggleWhyGraph: (open: boolean) => void;
  onApplySwap: (oldKey: string, newKey: string) => void;
}

function LoadingCard({ label }: { label: string }) {
  return (
    <div className="empty-state-card" role="status">
      <div className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

function CheckerPanel(p: ResultsPanelProps) {
  const { t, lang, cabinet } = p;
  const { checkResult, selectedBrandKeys } = cabinet;
  const isChecking = Boolean(p.switchingCountry) || cabinet.status === 'checking';
  return (
    <div id="panel-checker" role="tabpanel" aria-labelledby="tab-checker">
      <ResultsSummaryBar
        t={t}
        lang={lang}
        booting={!p.db}
        checking={isChecking}
        majorCount={cabinet.majorCount}
        moderateCount={cabinet.moderateCount}
        swapCount={checkResult.swaps.length}
        elapsedMs={checkResult.elapsedMs}
        hasCabinet={selectedBrandKeys.length > 0}
        showWhyGraph={p.showWhyGraph}
        onToggleWhyGraph={p.onToggleWhyGraph}
      />
      {p.db ? (
        <SecondOpinionPanel lang={lang} cabinet={cabinet} tourAskNonce={p.tourAskNonce} />
      ) : (
        <div className="so-panel-boot" aria-hidden="true">
          <span>{BOOT_PROGRESS_STRINGS[lang].aiPendingNote}</span>
        </div>
      )}
      {p.showWhyGraph && selectedBrandKeys.length > 0 && (
        <Suspense fallback={null}>
          <WhyGraphCompare
            clashes={checkResult.clashes}
            swaps={checkResult.swaps}
            elapsedMs={checkResult.elapsedMs}
            lang={lang}
          />
        </Suspense>
      )}
      {cabinet.lastSwapDiff && (
        <SwapDiffBanner diff={cabinet.lastSwapDiff} onUndo={cabinet.undoSwap} lang={lang} />
      )}
      <ClashResults
        t={t}
        lang={lang}
        engineReady={Boolean(p.db)}
        bootStage={p.bootStage}
        switchingCountry={Boolean(p.switchingCountry)}
        cabinet={cabinet}
        showRule={Boolean(p.judgeMode)}
        onApplySwap={p.onApplySwap}
      />
    </div>
  );
}

function ExplorerPanel({ db, cabinet, lang }: Pick<ResultsPanelProps, 'db' | 'cabinet' | 'lang'>) {
  const loading = MAP_STRINGS[lang].loading;
  let body: ReactNode;
  if (db) {
    body = (
      <Suspense fallback={<LoadingCard label={loading} />}>
        <GraphExplorer db={db} brandKeys={cabinet.selectedBrandKeys} foodKeys={cabinet.selectedFoodKeys} lang={lang} />
      </Suspense>
    );
  } else {
    body = <LoadingCard label={loading} />;
  }
  return (
    <div id="panel-explorer" role="tabpanel" aria-labelledby="tab-explorer">
      {body}
    </div>
  );
}

function SchedulePanel({ lang, cabinet }: Pick<ResultsPanelProps, 'lang' | 'cabinet'>) {
  const tt = cabinet.timetable;
  return (
    <div id="panel-schedule" role="tabpanel" aria-labelledby="tab-schedule">
      {tt && !tt.empty && (
        <div className="schedule-audio-bar">
          <ReadAloudButton
            text={buildScheduleSpeechText(tt, lang, cabinet.country)}
            lang={lang}
            country={cabinet.country}
            ariaLabel={READ_ALOUD_STRINGS[lang].readScheduleLabel}
            testId="schedule-read-aloud-btn"
          />
        </div>
      )}
      <Suspense fallback={<LoadingCard label="Loading Daily Schedule…" />}>
        <TimetableView timetable={tt} lang={lang} country={cabinet.country} />
      </Suspense>
    </div>
  );
}

export function ResultsPanel(p: ResultsPanelProps) {
  const { t, lang, cabinet } = p;
  const isChecking = Boolean(p.switchingCountry) || cabinet.status === 'checking';
  const shownClashCount = !p.db || isChecking ? null : cabinet.checkResult.clashes.length;
  return (
    <section className="results-panel" aria-label="Clash analysis results">
      <ResultsTabs
        t={t}
        activeTab={p.activeTab}
        clashCount={shownClashCount}
        onSelect={p.onSelectTab}
        actions={
          <DoctorVisitSheet
            personName={cabinet.activePerson}
            brands={cabinet.selectedBrandsList}
            foods={cabinet.selectedFoodsList}
            clashes={cabinet.checkResult.clashes}
            swaps={cabinet.checkResult.swaps}
            swapRefusal={cabinet.checkResult.swapRefusal ?? null}
            triple={cabinet.checkResult.triple ?? null}
            timetable={cabinet.timetable}
            lang={lang}
            country={cabinet.country}
          />
        }
      />
      {p.activeTab === 'schedule' && <SchedulePanel lang={lang} cabinet={cabinet} />}
      {p.activeTab === 'explorer' && <ExplorerPanel db={p.db} cabinet={cabinet} lang={lang} />}
      {p.activeTab === 'checker' && <CheckerPanel {...p} />}
    </section>
  );
}
