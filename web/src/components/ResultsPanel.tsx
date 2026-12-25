// Right-of-hero & full-page tab router: Warnings (2-column peacock wall + hero + add bar + details), Day plan, Why, For the doctor.
import { pickFocused, useHashFocusKeys } from '../focusFinding';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SafeSuspense } from './CrashGuard';
import { LIMITS } from '../../api/_lib/schema';
import type { CabinetPanelActions, ResultsTab } from '../appTypes';
import { getBootPreview, type BootStage } from '../bootPreview';
import type { DoseMap } from '../doseOverrides';
import { materializePickedBrands } from '../extPick';
import { buildWarningFindings, findingFocusIngredients, findingLinkTag } from '../findingsModel';
import type { CabinetState } from '../hooks/useCabinetState';
import { useSecondOpinion } from '../hooks/useSecondOpinion';
import type { Lang, UiStrings } from '../i18n';
import { BOOT_PROGRESS_STRINGS } from '../i18n/bootProgress';
import { MAP_STRINGS } from '../i18n/medicineMap';
import { READ_ALOUD_STRINGS } from '../i18n/readAloud';
import { buildScheduleSpeechText } from '../readAloud';
import type { BrandSummary } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { BootProgressCard } from './BootProgressCard';
import { BrandSearch } from './BrandSearch';
import { CheckStatusCard, FailedBrandsBanner } from './CheckStatusCard';
import { ClashResults, EmptyCabinetCard, NoClashCard } from './ClashResults';
import { mealsWithoutWarning } from '../meals';
import { EMPTY_NUTRIENT_TOTALS } from '../nutrientTotals';
import { DoctorTab } from './DoctorTab';
import { FoodToggles } from './FoodToggles';
import { GraphExplorer, LazyCaregiverAskDrawer, LazyStripScanner, TimetableView, WhyGraphCompare } from './lazy';
import { LoadingHint } from './LoadingHint';
import { NutrientTotalsCard } from './NutrientTotalsCard';
import { PasteListDrawer } from './PasteListDrawer';
import { ReadAloudButton } from './ReadAloudButton';
import { ResultsSummaryBar } from './ResultsSummaryBar';
import { SecondOpinionPanel } from './SecondOpinionPanel';
import { ShelfWall } from './ShelfWall';
import { SwapDiffBanner } from './SwapDiffBanner';
import { WarningsHero } from './WarningsHero';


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
  searchSeed?: string;
  householdActions: CabinetPanelActions;
  renderIntroRow?: (quietLinks: ReactNode, onTryNote?: () => void) => ReactNode;
  onSelectTab: (tab: ResultsTab) => void;
  onToggleWhyGraph: (open: boolean) => void;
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

function useCabinetOpinionData(cabinet: CabinetState, lang: Lang) {
  const { country, selectedBrandsList: brands, selectedFoodsList: foods } = cabinet;
  return useMemo(
    () => ({
      request: { country, lang, brands: brands.map((b) => b.name), foods: foods.map((f) => f.name) },
      items: [
        ...brands.map((b) => ({ key: `b:${b.key}`, name: b.name })),
        ...foods.map((f) => ({ key: `f:${f.key}`, name: f.name })),
      ],
      tooMany: brands.length > LIMITS.brands || foods.length > LIMITS.foods,
    }),
    [country, lang, brands, foods]
  );
}

function WarningsAddBar({
  t,
  lang,
  db,
  cabinet,
  searchSeed,
  sampleNonce,
}: Pick<ResultsPanelProps, 't' | 'lang' | 'db' | 'cabinet' | 'searchSeed'> & { sampleNonce: number }) {
  if (!db) {
    return (
      <div className="mc-add-bar mc-add-boot" role="status">
        <span className="boot-spinner" aria-hidden="true" />
        <span>{BOOT_PROGRESS_STRINGS[lang].searchLoading}</span>
      </div>
    );
  }
  const handleAddBrand = (brand: BrandSummary) => {
    void materializePickedBrands(db, [brand]).then(({ added, failed }) => {
      if (added[0]) cabinet.addBrand(added[0]);
      if (failed.length > 0) cabinet.setFailedBrands(failed);
    });
  };
  const handleAddBrands = (brands: BrandSummary[]) => {
    void materializePickedBrands(db, brands).then(({ added, failed }) => {
      if (added.length > 0) cabinet.addBrands(added);
      if (failed.length > 0) cabinet.setFailedBrands(failed);
    });
  };
  const handleAddNote = (brands: BrandSummary[], doses: DoseMap) => {
    void materializePickedBrands(db, brands).then(({ added, failed }) => {
      if (added.length > 0) cabinet.addFromNote(added, doses);
      if (failed.length > 0) cabinet.setFailedBrands(failed);
    });
  };
  return (
    <BrandSearch
      key={cabinet.country}
      db={db}
      selectedKeys={cabinet.selectedBrandKeys}
      onAddBrand={handleAddBrand}
      meals={cabinet.meals}
      selectedMeals={cabinet.selectedMeals}
      onToggleMeal={cabinet.toggleMeal}
      lang={lang}
      country={cabinet.country}
      externalQuery={searchSeed}
      photoSlot={
        <SafeSuspense fallback={<LoadingHint label="Loading scanner" />}>
          <LazyStripScanner
            db={db}
            selectedKeys={cabinet.selectedBrandKeys}
            onAddBrands={handleAddBrands}
            strings={t.scanner}
            country={cabinet.country}
            lang={lang}
          />
        </SafeSuspense>
      }
      pasteSlot={
        <PasteListDrawer
          db={db}
          selectedKeys={cabinet.selectedBrandKeys}
          lang={lang}
          country={cabinet.country}
          onAddBrands={handleAddBrands}
          sampleNonce={sampleNonce}
          replacesSample={cabinet.activePerson !== 'Custom'}
          onAddNote={handleAddNote}
        />
      }
    />
  );
}

function useTourOpinionTrigger(
  nonce: number | undefined,
  canAsk: boolean,
  ask: (opts?: { timeoutMs?: number }) => void
) {
  const lastNonceRef = useRef(0);
  useEffect(() => {
    if (nonce && nonce !== lastNonceRef.current && canAsk) {
      lastNonceRef.current = nonce;
      ask({ timeoutMs: 5000 });
    }
  }, [nonce, canAsk, ask]);
}

function WarningsRightColumn(p: {
  props: ResultsPanelProps;
  findings: ReturnType<typeof buildWarningFindings>;
  activeFinding: ReturnType<typeof buildWarningFindings>[number] | null;
  isChecking: boolean;
  aiLoading: boolean;
  aiDisabled: boolean;
  heroOwnsAskBtn: boolean;
  onSelectFinding: (id: string) => void;
  onAskAi: () => void;
}) {
  const { props, findings, activeFinding, isChecking } = p;
  const { t, lang, db, cabinet } = props;
  if (!db) return <BootProgressCard country={cabinet.country} lang={lang} stage={props.bootStage} />;
  if (props.switchingCountry) return <CheckStatusCard lang={lang} failed={false} />;
  if (cabinet.selectedBrandKeys.length === 0) {
    if (cabinet.failedBrands.length > 0) {
      return <CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} />;
    }
    return <EmptyCabinetCard t={t} cabinet={cabinet} />;
  }
  if (cabinet.status === 'failed') {
    return <CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} />;
  }
  if (isChecking && findings.length === 0) return <CheckStatusCard lang={lang} failed={false} />;
  const nutrients = <NutrientTotalsCard nutrients={cabinet.checkResult.nutrients ?? EMPTY_NUTRIENT_TOTALS} lang={lang} />;
  if (!activeFinding) {
    if (cabinet.failedBrands.length > 0) {
      return (
        <div>
          <CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} />
          {nutrients}
        </div>
      );
    }
    return (
      <div>
        {nutrients}
        <NoClashCard t={t} lang={lang} cabinet={cabinet} showRule={Boolean(props.judgeMode)} />
      </div>
    );
  }
  return (
    <div>
    <FailedBrandsBanner lang={lang} failedBrands={cabinet.failedBrands} />
    <WarningsHero
      findings={findings}
      activeFinding={activeFinding}
      activePerson={cabinet.activePerson}
      lang={lang}
      country={cabinet.country}
      aiLoading={p.aiLoading}
      aiDisabled={p.aiDisabled}
      askTestId={p.heroOwnsAskBtn ? 'so-ask' : undefined}
      onSelectFinding={p.onSelectFinding}
      onAskAi={p.onAskAi}
      onSeeWhy={() => props.onSelectTab('explorer')}
    />
    {nutrients}
    </div>
  );
}

function WarningsPanel(p: ResultsPanelProps) {
  const { t, lang, db, cabinet, householdActions } = p;
  const { checkResult, selectedBrandKeys } = cabinet;
  const isChecking = Boolean(p.switchingCountry) || cabinet.status === 'checking';
  const preview = !db ? getBootPreview(cabinet.country) : null;
  const shownPeople = db ? cabinet.people : (preview?.people ?? []);
  const shownPerson = db ? cabinet.activePerson : (preview?.activePerson ?? cabinet.activePerson);

  const findings = useMemo(
    () => buildWarningFindings(checkResult.clashes, checkResult.triple, checkResult.brain),
    [checkResult.clashes, checkResult.triple, checkResult.brain]
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const focusKeys = useHashFocusKeys();
  const focusedId = useMemo(() => pickFocused(findings, focusKeys), [findings, focusKeys]);
  const shownId = selectedId ?? focusedId;
  const [sampleNonce, setSampleNonce] = useState(0);
  const activeFinding = useMemo(
    () => findings.find((f) => f.id === shownId) ?? findings[0] ?? null,
    [findings, shownId]
  );
  const focusIngredients = useMemo(() => findingFocusIngredients(activeFinding), [activeFinding]);

  const { request, items, tooMany } = useCabinetOpinionData(cabinet, lang);
  const opinion = useSecondOpinion(request);
  useTourOpinionTrigger(p.tourAskNonce, !tooMany && request.brands.length > 0 && items.length >= 2, opinion.ask);

  const askAndScroll = () => {
    if (!tooMany && items.length >= 2) opinion.ask();
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="second-opinion"]');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  };

  const focusSearch = () => document.getElementById('brand-search-input')?.focus();
  const ready = Boolean(db) && !p.switchingCountry;
  const showFindingsHero =
    ready &&
    selectedBrandKeys.length > 0 &&
    cabinet.status !== 'failed' &&
    !(isChecking && findings.length === 0) &&
    activeFinding !== null;
  const highlightKeys = showFindingsHero && activeFinding ? activeFinding.brandKeys : [];
  const linkTag = showFindingsHero && activeFinding ? findingLinkTag(activeFinding, lang, cabinet.country) : '';
  const heroOwnsAskBtn = showFindingsHero && !opinion.outcome && !opinion.loading && items.length >= 2;

  return (
    <div id="panel-checker" role="tabpanel" aria-labelledby="tab-checker">
      <div className="mc-warnings-grid">
        <div className="mc-wall-col">
          <ShelfWall
            t={t}
            lang={lang}
            country={cabinet.country}
            people={shownPeople}
            activePerson={shownPerson}
            brands={cabinet.selectedBrandsList}
            previewNames={preview?.brandNames}
            dosesByKey={cabinet.dosesByKey}
            swaps={checkResult.swaps}
            highlightKeys={highlightKeys}
            focusIngredients={showFindingsHero ? focusIngredients : []}
            linkTag={linkTag}
            linkId={activeFinding?.id ?? 'none'}
            disabled={!db}
            onSelectPerson={cabinet.selectPerson}
            onChangeDose={cabinet.setBrandDose}
            onRemoveBrand={cabinet.removeBrand}
            onApplySwap={p.onApplySwap}
            onFocusSearch={focusSearch}
          />
        </div>

        <WarningsRightColumn
          props={p}
          findings={findings}
          activeFinding={activeFinding}
          isChecking={isChecking}
          aiLoading={opinion.loading}
          aiDisabled={tooMany || items.length < 2}
          heroOwnsAskBtn={heroOwnsAskBtn}
          onSelectFinding={setSelectedId}
          onAskAi={askAndScroll}
        />
      </div>

      <WarningsAddBar t={t} lang={lang} db={db} cabinet={cabinet} searchSeed={p.searchSeed} sampleNonce={sampleNonce} />

      {p.renderIntroRow?.(
        <div className="mc-foods-row">
          <FoodToggles
            t={t}
            lang={lang}
            country={cabinet.country}
            foods={cabinet.foods}
            selectedKeys={cabinet.selectedFoodKeys}
            onToggle={cabinet.toggleFood}
            meals={cabinet.selectedMeals}
            quietMeals={cabinet.status === 'done' ? mealsWithoutWarning(cabinet.selectedMeals, checkResult.clashes) : []}
            onRemoveMeal={cabinet.toggleMeal}
          />
          {db && (
            <SafeSuspense fallback={<LoadingHint label="Loading caregiver assistant" />}>
              <LazyCaregiverAskDrawer
                onAsk={householdActions.askCaregiver}
                onHouseholdMutated={householdActions.householdMutated}
                lang={lang}
                country={cabinet.country}
              />
            </SafeSuspense>
          )}
        </div>,
        db ? () => setSampleNonce((n) => n + 1) : undefined
      )}

      <div className="mc-below-fold">
        {db && (
          <SecondOpinionPanel
            lang={lang}
            cabinet={cabinet}
            opinion={opinion}
            items={items}
            tooMany={tooMany}
            heroHasAskButton={heroOwnsAskBtn}
          />
        )}
        {!db && (
          <div className="so-panel-boot" aria-hidden="true">
            <span>{BOOT_PROGRESS_STRINGS[lang].aiPendingNote}</span>
          </div>
        )}
        <ResultsSummaryBar
          t={t}
          lang={lang}
          booting={!db}
          checking={isChecking}
          majorCount={cabinet.majorCount}
          moderateCount={cabinet.moderateCount}
          swapCount={checkResult.swaps.length}
          elapsedMs={checkResult.elapsedMs}
          hasCabinet={selectedBrandKeys.length > 0}
          showWhyGraph={p.showWhyGraph}
          onToggleWhyGraph={p.onToggleWhyGraph}
        />
        {p.showWhyGraph && selectedBrandKeys.length > 0 && (
          <SafeSuspense fallback={null}>
            <WhyGraphCompare
              clashes={checkResult.clashes}
              swaps={checkResult.swaps}
              elapsedMs={checkResult.elapsedMs}
              lang={lang}
            />
          </SafeSuspense>
        )}
        {cabinet.lastSwapDiff && (
          <SwapDiffBanner diff={cabinet.lastSwapDiff} onUndo={cabinet.undoSwap} lang={lang} />
        )}
        {showFindingsHero && (
          <ClashResults
            t={t}
            lang={lang}
            engineReady={Boolean(db)}
            bootStage={p.bootStage}
            switchingCountry={Boolean(p.switchingCountry)}
            cabinet={cabinet}
            showRule={Boolean(p.judgeMode)}
            selectedFindingId={activeFinding?.id ?? null}
            onSelectFinding={setSelectedId}
            onApplySwap={p.onApplySwap}
          />
        )}
      </div>
    </div>
  );
}

function ExplorerPanel({ db, cabinet, lang }: Pick<ResultsPanelProps, 'db' | 'cabinet' | 'lang'>) {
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
  return (
    <section className="mc-results" aria-label="MedClash workspace">
      {p.activeTab === 'checker' && <WarningsPanel {...p} />}
      {p.activeTab === 'schedule' && <SchedulePanel lang={p.lang} cabinet={p.cabinet} />}
      {p.activeTab === 'explorer' && <ExplorerPanel db={p.db} cabinet={p.cabinet} lang={p.lang} />}
      {p.activeTab === 'doctor' && <DoctorPanel lang={p.lang} cabinet={p.cabinet} />}
    </section>
  );
}
