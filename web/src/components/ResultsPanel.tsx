// Full-page 4-tab router: Warnings, Day plan, Why (medicine map), and For the doctor.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CabinetPanelActions, ResultsTab } from '../appTypes';
import type { BootProgress, BootStage } from '../bootPreview';
import type { CabinetState } from '../hooks/useCabinetState';
import type { Lang, UiStrings } from '../i18n';
import { MAP_STRINGS } from '../i18n/medicineMap';
import { READ_ALOUD_STRINGS } from '../i18n/readAloud';
import { buildScheduleSpeechText } from '../readAloud';
import type { MedClashWorkerClient } from '../workerClient';
import { SafeSuspense } from './CrashGuard';
import { DoctorTab } from './DoctorTab';
import { GraphExplorer, TimetableView } from './lazy';
import { ReadAloudButton } from './ReadAloudButton';
import { WarningsPanel } from './WarningsPanel';

export interface ResultsPanelProps {
  t: UiStrings;
  lang: Lang;
  db: MedClashWorkerClient | null;
  bootStage: BootStage;
  bootProgress?: BootProgress;
  switchingCountry?: boolean;
  cabinet: CabinetState;
  activeTab: ResultsTab;
  showWhyGraph: boolean;
  judgeMode?: boolean;
  tourAskNonce?: number;
  searchSeed?: string;
  compareOpen?: boolean;
  householdActions: CabinetPanelActions;
  renderIntroRow?: (quietLinks: ReactNode, onTryNote?: () => void, promotedToHero?: boolean) => ReactNode;
  onSelectTab: (tab: ResultsTab) => void;
  onToggleWhyGraph: (open: boolean) => void;
  onToggleCompare?: () => void;
  onApplySwap: (oldKey: string, newKey: string) => void;
}

function LoadingCard({ label }: { label: string }) {
  return (
    <div className="mc-state-card" role="status">
      <div className="mc-spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

function ExplorerPanel({
  db,
  cabinet,
  lang,
  selectedFindingId,
}: Pick<ResultsPanelProps, 'db' | 'cabinet' | 'lang'> & { selectedFindingId: string | null }) {
  const loading = MAP_STRINGS[lang].loading;
  const aiMeals = useMemo(() => cabinet.selectedMeals.filter((m) => m.key.startsWith('ai:')), [cabinet.selectedMeals]);
  return (
    <div id="panel-explorer" role="tabpanel" aria-labelledby="tab-explorer">
      {db ? (
        <SafeSuspense fallback={<LoadingCard label={loading} />}>
          <GraphExplorer
            db={db}
            brandKeys={cabinet.selectedBrandKeys}
            foodKeys={cabinet.selectedFoodKeys}
            mealKeys={cabinet.selectedMealKeys}
            aiMeals={aiMeals}
            foods={cabinet.foods}
            selectedFindingId={selectedFindingId}
            lang={lang}
          />
        </SafeSuspense>
      ) : (
        <LoadingCard label={loading} />
      )}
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
      <SafeSuspense fallback={<LoadingCard label="Loading Day plan…" />}>
        <TimetableView timetable={tt} lang={lang} country={cabinet.country} />
      </SafeSuspense>
    </div>
  );
}

function DoctorPanel({ lang, cabinet }: Pick<ResultsPanelProps, 'lang' | 'cabinet'>) {
  return (
    <div id="panel-doctor" role="tabpanel" aria-labelledby="tab-doctor">
      <DoctorTab
        personName={cabinet.activePerson}
        brands={cabinet.selectedBrandsList}
        foods={cabinet.selectedFoodsList}
        clashes={cabinet.checkResult.clashes}
        swaps={cabinet.checkResult.swaps}
        swapRefusal={cabinet.checkResult.swapRefusal ?? null}
        triple={cabinet.checkResult.triple ?? null}
        brain={cabinet.checkResult.brain ?? null}
        nutrients={cabinet.checkResult.nutrients}
        timetable={cabinet.timetable}
        doses={cabinet.dosesByKey}
        lang={lang}
        country={cabinet.country}
      />
    </div>
  );
}

export function ResultsPanel(p: ResultsPanelProps) {
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  useEffect(() => {
    const clearSelection = () => setSelectedFindingId(null);
    window.addEventListener('hashchange', clearSelection);
    return () => window.removeEventListener('hashchange', clearSelection);
  }, []);
  return (
    <section className="mc-results" aria-label="MedClash workspace">
      {p.activeTab === 'checker' && (
        <WarningsPanel {...p} selectedFindingId={selectedFindingId} onSelectFinding={setSelectedFindingId} />
      )}
      {p.activeTab === 'schedule' && <SchedulePanel lang={p.lang} cabinet={p.cabinet} />}
      {p.activeTab === 'explorer' && (
        <ExplorerPanel db={p.db} cabinet={p.cabinet} lang={p.lang} selectedFindingId={selectedFindingId} />
      )}
      {p.activeTab === 'doctor' && <DoctorPanel lang={p.lang} cabinet={p.cabinet} />}
    </section>
  );
}
