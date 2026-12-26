// MedClash app shell: composes engine boot, cabinet hooks, v2 frame, 4 tabs, and footer.
import { lazy, useCallback, useEffect, useState } from 'react';
import { SafeSuspense } from './components/CrashGuard';
import type { ResultsTab } from './appTypes';
import { AppFooter } from './components/AppFooter';
import { AppHeader } from './components/AppHeader';
import { BootError } from './components/BootError';
import { DevExportMenu } from './components/DevExportMenu';
import { HeroStrip } from './components/HeroStrip';
import { JudgeModeSection } from './components/JudgeModeSection';
import { preloadHeavyUi } from './components/lazy';
import { ResultsPanel } from './components/ResultsPanel';
import { SpotlightTour } from './components/SpotlightTour';
import { TourSection } from './components/TourSection';
import { useAiCompare } from './hooks/useAiCompare';
import { useCabinetChecks } from './hooks/useCabinetChecks';
import { useCabinetState } from './hooks/useCabinetState';
import { useCountryPack } from './hooks/useCountryPack';
import { useDeepLinkPerson } from './hooks/useDeepLinkPerson';
import { useEngineBoot } from './hooks/useEngineBoot';
import { useGuidedTour } from './hooks/useGuidedTour';
import { useHouseholdActions } from './hooks/useHouseholdActions';
import { useJudgeMode } from './hooks/useJudgeMode';
import { useElderMode, useLanguage } from './hooks/useLanguage';
import { useLlmBaseline } from './hooks/useLlmBaseline';
import { useSpotlightTour } from './hooks/useSpotlightTour';
import { useSwap } from './hooks/useSwap';
import { useTheme } from './hooks/useTheme';
import './look/frame.css';
import './look/gaps.css';
import './look/overlays.css';
import './look/warnings.css';

const AiVsGraphPanel = lazy(() =>
  import('./components/AiVsGraphPanel').then((m) => ({ default: m.AiVsGraphPanel }))
);

export function App() {
  const { lang, setLang, t } = useLanguage();
  const { elderMode, setElderMode } = useElderMode();
  const { theme, cycleTheme } = useTheme();
  const judge = useJudgeMode();
  const [activeTab, setActiveTab] = useState<ResultsTab>('checker');
  const [showWhyGraph, setShowWhyGraph] = useState(false);
  const [tourAskNonce, setTourAskNonce] = useState(0);

  const cabinet = useCabinetState();
  const { db, bootStage, bootProgress, bootError, opfsBridge, storageMode } = useEngineBoot(
    cabinet.country,
    cabinet.applyBoot,
    cabinet.setPeople,
    cabinet.setFailedBrands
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
  const isChecking = switchingCountry || cabinet.status === 'checking';
  const shownClashCount = !db || isChecking ? null : cabinet.checkResult.clashes.length;
  const spotlight = useSpotlightTour({
    engineReady: Boolean(db),
    firstClashReady: Boolean(db) && !isChecking && cabinet.checkResult.clashes.length > 0,
    country: cabinet.country,
    activePerson: cabinet.activePerson,
    selectPerson: cabinet.selectPerson,
    switchCountry,
    setActiveTab,
    setCompareOpen: aiCompare.setOpen,
    triggerSecondOpinion,
  });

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

  return (
    <div className={`app-shell mc-page${judge.judgeMode ? '' : ' plain-view'}`}>
      <a href="#main-content" className="skip-link">
        {t.skipToMain}
      </a>

      <AppHeader
        t={t}
        db={db}
        country={cabinet.country}
        lang={lang}
        theme={theme}
        elderMode={elderMode}
        judgeMode={judge.judgeMode}
        storageMode={storageMode}
        activeTab={activeTab}
        clashCount={shownClashCount}
        onSelectTab={setActiveTab}
        onCountryChange={(c) => void switchCountry(c)}
        onLangChange={setLang}
        onCycleTheme={cycleTheme}
        onElderModeChange={setElderMode}
        onToggleJudgeMode={() => judge.setJudgeMode((v) => !v)}
      />

      {judge.judgeMode && <JudgeModeSection db={db} storageMode={storageMode} actions={judgeActions} />}

      <TourSection
        tour={tour}
        engineReady={Boolean(db)}
        clashCount={cabinet.checkResult.clashes.length}
        hasSwaps={cabinet.checkResult.swaps.length > 0}
        lang={lang}
      />

      <main id="main-content" className="mc-main">
        <ResultsPanel
          t={t}
          lang={lang}
          db={db}
          bootStage={bootStage}
          bootProgress={bootProgress}
          switchingCountry={switchingCountry}
          cabinet={cabinet}
          activeTab={activeTab}
          showWhyGraph={showWhyGraph}
          judgeMode={judge.judgeMode}
          tourAskNonce={tourAskNonce}
          searchSeed={judge.judgeSearchSeed}
          compareOpen={aiCompare.open}
          householdActions={household}
          renderIntroRow={(quietLinks, onTryNote, promotedToHero) => (
            <>
              <HeroStrip
                t={t}
                lang={lang}
                showDemoButton={!tour.tourOpen}
                hidePromoted={promotedToHero}
                onStartTour={tour.start}
                onStartSpotlightTour={spotlight.start}
                onTryNote={onTryNote}
                compareOpen={aiCompare.open}
                onToggleCompare={() => aiCompare.setOpen((v) => !v)}
                quietLinks={quietLinks}
              />
              {aiCompare.open && (
                <SafeSuspense fallback={null}>
                  <AiVsGraphPanel
                    data={baseline}
                    lang={lang}
                    country={cabinet.country}
                    onTryCase={(c) => void aiCompare.tryCase(c)}
                    onClose={() => aiCompare.setOpen(false)}
                  />
                </SafeSuspense>
              )}
            </>
          )}
          onSelectTab={setActiveTab}
          onToggleWhyGraph={setShowWhyGraph}
          onToggleCompare={() => aiCompare.setOpen((v) => !v)}
          onApplySwap={applySwap}
        />
      </main>

      <SpotlightTour
        open={spotlight.open}
        step={spotlight.step}
        total={spotlight.total}
        autoDismiss={spotlight.autoDismiss}
        fading={spotlight.fading}
        lang={lang}
        country={cabinet.country}
        activePerson={cabinet.activePerson}
        onNext={spotlight.next}
        onBack={spotlight.back}
        onSkip={spotlight.skip}
        onDismissQuiet={spotlight.dismissQuiet}
      />

      <AppFooter
        t={t}
        lang={lang}
        tools={
          <DevExportMenu
            t={t}
            db={db}
            lang={lang}
            activePerson={cabinet.activePerson}
            selectedBrandKeys={cabinet.selectedBrandKeys}
            selectedFoodKeys={cabinet.selectedFoodKeys}
            storageMode={storageMode}
            linkCopied={household.linkCopied}
            onShare={household.shareLink}
            onDownloadCypher={household.downloadCypher}
            onClear={cabinet.clearCabinet}
            onResetDemo={household.resetDemo}
          />
        }
      />
    </div>
  );
}
