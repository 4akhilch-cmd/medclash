// MedClash app shell: composes the engine boot, cabinet state hooks and the page sections.
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { ResultsTab } from './appTypes';
import { AppFooter } from './components/AppFooter';
import { AppHeader } from './components/AppHeader';
import { BootError } from './components/BootError';
import { CabinetPanel } from './components/CabinetPanel';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { HeroStrip } from './components/HeroStrip';
import { JudgeModeSection } from './components/JudgeModeSection';
import { preloadHeavyUi } from './components/lazy';
import { MobileClashJump } from './components/MobileClashJump';
import { ResultsPanel } from './components/ResultsPanel';
import { TourSection } from './components/TourSection';

const AiVsGraphPanel = lazy(() =>
  import('./components/AiVsGraphPanel').then((m) => ({ default: m.AiVsGraphPanel }))
);
import { scoreText } from './llmBaseline';
import { useAiCompare } from './hooks/useAiCompare';
import { useCabinetChecks } from './hooks/useCabinetChecks';
import { useCabinetState } from './hooks/useCabinetState';
import { useCountryPack } from './hooks/useCountryPack';
import { useDeepLinkPerson } from './hooks/useDeepLinkPerson';
import { useEngineBoot } from './hooks/useEngineBoot';
import { useGuidedTour } from './hooks/useGuidedTour';
import { useHouseholdActions } from './hooks/useHouseholdActions';
import { useJudgeMode } from './hooks/useJudgeMode';
import { useLlmBaseline } from './hooks/useLlmBaseline';
import { useElderMode, useLanguage } from './hooks/useLanguage';
import { useSwap } from './hooks/useSwap';

export function App() {
  const { lang, setLang, t } = useLanguage();
  const { elderMode, setElderMode } = useElderMode();
  const judge = useJudgeMode();
  const [activeTab, setActiveTab] = useState<ResultsTab>('checker');
  const [showWhyGraph, setShowWhyGraph] = useState(false);
  const [tourAskNonce, setTourAskNonce] = useState(0);

  const cabinet = useCabinetState();
  const { db, bootStage, bootError, opfsBridge, storageMode } = useEngineBoot(
    cabinet.country,
    cabinet.applyBoot,
    cabinet.setPeople
  );
  useCabinetChecks(db, cabinet);
  useDeepLinkPerson(db, cabinet.people, cabinet.selectPerson);
  useEffect(() => {
    if (db) preloadHeavyUi();
  }, [db]);

  const { switchCountry, switchingCountry } = useCountryPack(db, cabinet);
  const triggerSecondOpinion = useCallback(() => setTourAskNonce((n) => n + 1), []);
  const tour = useGuidedTour(switchCountry, setActiveTab, triggerSecondOpinion);
  const { applySwap, runSwapDemo } = useSwap(db, cabinet, setActiveTab, tour.onSwapApplied);
  const household = useHouseholdActions(db, opfsBridge, cabinet);
  const baseline = useLlmBaseline(Boolean(db));
  const aiCompare = useAiCompare(cabinet, switchCountry, setActiveTab);

  const { selectPerson, setSelectedFoodKeys } = cabinet;
  const judgeActions = {
    wasm: () => {
      setActiveTab('checker');
      selectPerson('Grandpa');
    },
    cypherPaths: () => {
      setActiveTab('checker');
      selectPerson('Dad');
      setSelectedFoodKeys(['grapefruitjuice']);
      setShowWhyGraph(true);
    },
    notExistsSwap: runSwapDemo,
    hybridSearch: () => judge.seedSearch('Bruffen'),
    close: () => judge.setJudgeMode(false),
  };

  if (bootError) return <BootError message={bootError} />;

  const clashCount = cabinet.checkResult.clashes.length;
  return (
    <div className={`app-shell${judge.judgeMode ? '' : ' plain-view'}`}>
      <a href="#main-content" className="skip-link">
        {t.skipToMain}
      </a>
      <DisclaimerBanner t={t} />
      <AppHeader
        t={t}
        db={db}
        country={cabinet.country}
        lang={lang}
        elderMode={elderMode}
        judgeMode={judge.judgeMode}
        storageMode={storageMode}
        onCountryChange={(c) => void switchCountry(c)}
        onLangChange={setLang}
        onElderModeChange={setElderMode}
        onToggleJudgeMode={() => judge.setJudgeMode((v) => !v)}
      />
      <HeroStrip
        t={t}
        showDemoButton={!tour.tourOpen}
        onStartTour={tour.start}
        hasBenchmark={baseline !== null}
        benchmarkScore={baseline?.suites.blind_v2?.hybrid ? scoreText(baseline.suites.blind_v2.hybrid) : undefined}
        compareOpen={aiCompare.open}
        onToggleCompare={() => aiCompare.setOpen((v) => !v)}
      />
      {baseline && aiCompare.open && (
        <Suspense fallback={null}>
          <AiVsGraphPanel
            data={baseline}
            lang={lang}
            onTryCase={(c) => void aiCompare.tryCase(c)}
            onClose={() => aiCompare.setOpen(false)}
          />
        </Suspense>
      )}
      {judge.judgeMode && <JudgeModeSection db={db} storageMode={storageMode} actions={judgeActions} />}
      <TourSection
        tour={tour}
        engineReady={Boolean(db)}
        clashCount={clashCount}
        hasSwaps={cabinet.checkResult.swaps.length > 0}
        lang={lang}
      />
      <main id="main-content" className="main-container">
        <CabinetPanel
          t={t}
          lang={lang}
          db={db}
          cabinet={cabinet}
          storageMode={storageMode}
          searchSeed={judge.judgeSearchSeed}
          actions={household}
        />
        <ResultsPanel
          t={t}
          lang={lang}
          db={db}
          bootStage={bootStage}
          switchingCountry={switchingCountry}
          cabinet={cabinet}
          activeTab={activeTab}
          showWhyGraph={showWhyGraph}
          judgeMode={judge.judgeMode}
          tourAskNonce={tourAskNonce}
          onSelectTab={setActiveTab}
          onToggleWhyGraph={setShowWhyGraph}
          onApplySwap={applySwap}
        />
      </main>
      {activeTab === 'checker' && !switchingCountry && clashCount > 0 && <MobileClashJump t={t} clashCount={clashCount} />}
      <AppFooter t={t} lang={lang} />
    </div>
  );
}
