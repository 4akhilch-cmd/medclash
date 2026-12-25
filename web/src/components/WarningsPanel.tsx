// Warnings tab panel: peacock shelf wall, plain-language findings hero, add bar, food toggles, and details below the fold.
import { useEffect, useMemo, useRef, useState } from 'react';
import { getBootPreview } from '../bootPreview';
import { buildWarningFindings, findingFocusIngredients, findingLinkTag } from '../findingsModel';
import { resolveActiveFinding, useHashFocusKeys } from '../focusFinding';
import { useSecondOpinion } from '../hooks/useSecondOpinion';
import { BOOT_PROGRESS_STRINGS } from '../i18n/bootProgress';
import { liveBrandsNeedingAi, shelfAnswerSource } from '../liveFormulary';
import { mealsWithoutWarning } from '../meals';
import { cabinetSignature } from '../secondOpinionClient';
import type { BrandSummary } from '../types';
import { ClashResults } from './ClashResults';
import { SafeSuspense } from './CrashGuard';
import { FoodToggles } from './FoodToggles';
import { LazyCaregiverAskDrawer, WhyGraphCompare } from './lazy';
import { LoadingHint } from './LoadingHint';
import type { ResultsPanelProps } from './ResultsPanel';
import { ResultsSummaryBar } from './ResultsSummaryBar';
import { SecondOpinionPanel } from './SecondOpinionPanel';
import { ShelfWall } from './ShelfWall';
import { SwapDiffBanner } from './SwapDiffBanner';
import { useCabinetOpinionData, WarningsAddBar, WarningsRightColumn } from './WarningsColumn';

function useTourOpinionTrigger(nonce: number | undefined, canAsk: boolean, ask: (opts?: { timeoutMs?: number }) => void) {
  const lastNonceRef = useRef(0);
  useEffect(() => {
    if (nonce && nonce !== lastNonceRef.current && canAsk) {
      lastNonceRef.current = nonce;
      ask({ timeoutMs: 5000 });
    }
  }, [nonce, canAsk, ask]);
}

function useLiveAiFallback(
  liveAiCount: number,
  canAsk: boolean,
  sig: string,
  ask: () => void
) {
  const askedSigRef = useRef('');
  useEffect(() => {
    if (liveAiCount === 0 || !canAsk || askedSigRef.current === sig) return;
    askedSigRef.current = sig;
    ask();
  }, [liveAiCount, canAsk, sig, ask]);
}

function WarningsBelowFold(p: {
  props: ResultsPanelProps;
  opinion: ReturnType<typeof useSecondOpinion>;
  items: { key: string; name: string }[];
  tooMany: boolean;
  liveAiBrands: readonly BrandSummary[];
  heroOwnsAskBtn: boolean;
  isChecking: boolean;
  showFindingsHero: boolean;
  activeFindingId: string | null;
  onSelectFinding: (id: string) => void;
}) {
  const { props, opinion, items, tooMany, liveAiBrands, heroOwnsAskBtn, isChecking, showFindingsHero, activeFindingId, onSelectFinding } = p;
  const { t, lang, db, cabinet } = props;
  const { checkResult, selectedBrandKeys } = cabinet;
  return (
    <div className="mc-below-fold">
      {db ? (
        <SecondOpinionPanel lang={lang} cabinet={cabinet} opinion={opinion} items={items} tooMany={tooMany} liveAiBrands={liveAiBrands} heroHasAskButton={heroOwnsAskBtn} />
      ) : (
        <div className="so-panel-boot" aria-hidden="true"><span>{BOOT_PROGRESS_STRINGS[lang].aiPendingNote}</span></div>
      )}
      <ResultsSummaryBar t={t} lang={lang} booting={!db} checking={isChecking} majorCount={cabinet.majorCount} moderateCount={cabinet.moderateCount} swapCount={checkResult.swaps.length} elapsedMs={checkResult.elapsedMs} hasCabinet={selectedBrandKeys.length > 0} showWhyGraph={props.showWhyGraph} onToggleWhyGraph={props.onToggleWhyGraph} />
      {props.showWhyGraph && selectedBrandKeys.length > 0 && (
        <SafeSuspense fallback={null}>
          <WhyGraphCompare clashes={checkResult.clashes} swaps={checkResult.swaps} elapsedMs={checkResult.elapsedMs} lang={lang} onClose={() => props.onToggleWhyGraph(false)} />
        </SafeSuspense>
      )}
      {cabinet.lastSwapDiff && <SwapDiffBanner diff={cabinet.lastSwapDiff} onUndo={cabinet.undoSwap} lang={lang} />}
      {showFindingsHero && (
        <ClashResults t={t} lang={lang} engineReady={Boolean(db)} bootStage={props.bootStage} switchingCountry={Boolean(props.switchingCountry)} cabinet={cabinet} showRule={Boolean(props.judgeMode)} selectedFindingId={activeFindingId} onSelectFinding={onSelectFinding} onApplySwap={props.onApplySwap} />
      )}
    </div>
  );
}

function WarningsFoodsRow({ props }: { props: ResultsPanelProps }) {
  const { t, lang, db, cabinet, householdActions } = props;
  return (
    <div className="mc-foods-row">
      <FoodToggles
        t={t} lang={lang} country={cabinet.country} foods={cabinet.foods} selectedKeys={cabinet.selectedFoodKeys}
        onToggle={cabinet.toggleFood} meals={cabinet.selectedMeals}
        quietMeals={cabinet.status === 'done' ? mealsWithoutWarning(cabinet.selectedMeals, cabinet.checkResult.clashes) : []}
        onRemoveMeal={cabinet.toggleMeal}
      />
      {db && (
        <SafeSuspense fallback={<LoadingHint label="Loading caregiver assistant" />}>
          <LazyCaregiverAskDrawer onAsk={householdActions.askCaregiver} onHouseholdMutated={householdActions.householdMutated} lang={lang} country={cabinet.country} />
        </SafeSuspense>
      )}
    </div>
  );
}

interface WarningsPanelProps extends ResultsPanelProps {
  selectedFindingId?: string | null;
  onSelectFinding?: (id: string) => void;
}

function scrollToOpinion() {
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>('[data-testid="second-opinion"]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });
}

function useActiveFinding(cabinet: ResultsPanelProps['cabinet'], selectedProp: string | null | undefined, onSelect?: (id: string) => void) {
  const { checkResult } = cabinet;
  const findings = useMemo(
    () => buildWarningFindings(checkResult.clashes, checkResult.triple, checkResult.brain),
    [checkResult.clashes, checkResult.triple, checkResult.brain]
  );
  const [localId, setLocalId] = useState<string | null>(null);
  const selectedId = onSelect ? (selectedProp ?? null) : localId;
  const setSelectedId = onSelect ?? setLocalId;
  const focusKeys = useHashFocusKeys();
  const activeFinding = useMemo(
    () => resolveActiveFinding(findings, selectedId, focusKeys),
    [findings, selectedId, focusKeys]
  );
  const focusIngredients = useMemo(() => findingFocusIngredients(activeFinding), [activeFinding]);
  return { findings, activeFinding, focusIngredients, setSelectedId };
}

export function WarningsPanel(p: WarningsPanelProps) {
  const { t, lang, db, cabinet } = p;
  const { checkResult, selectedBrandKeys } = cabinet;
  const isChecking = Boolean(p.switchingCountry) || cabinet.status === 'checking';
  const preview = !db ? getBootPreview(cabinet.country) : null;
  const { findings, activeFinding, focusIngredients, setSelectedId } = useActiveFinding(cabinet, p.selectedFindingId, p.onSelectFinding);
  const [sampleNonce, setSampleNonce] = useState(0);
  const { request, items, tooMany } = useCabinetOpinionData(cabinet, lang);
  const opinion = useSecondOpinion(request);
  const liveAiBrands = useMemo(() => liveBrandsNeedingAi(cabinet.selectedBrandsList), [cabinet.selectedBrandsList]);
  const canAsk = !tooMany && request.brands.length > 0 && items.length >= 2;
  useTourOpinionTrigger(p.tourAskNonce, canAsk, opinion.ask);
  useLiveAiFallback(liveAiBrands.length, canAsk, cabinetSignature(request), opinion.ask);
  const askAndScroll = () => { if (!tooMany && items.length >= 2) opinion.ask(); scrollToOpinion(); };
  const onTryNote = db ? () => setSampleNonce((n) => n + 1) : undefined;
  const ready = Boolean(db) && !p.switchingCountry;
  const showFindingsHero = ready && selectedBrandKeys.length > 0 && cabinet.status !== 'failed' && !(isChecking && findings.length === 0) && activeFinding !== null;
  const heroOwnsAskBtn = showFindingsHero && !opinion.outcome && !opinion.loading && items.length >= 2 && liveAiBrands.length === 0;
  const hasAiOnlyAnswer = Boolean(
    opinion.outcome && opinion.outcome.kind !== 'unavailable' &&
    opinion.outcome.opinion.concerns.length > 0 && checkResult.clashes.length === 0
  );
  const answerSource = shelfAnswerSource(cabinet.selectedBrandsList, hasAiOnlyAnswer);

  return (
    <div id="panel-checker" role="tabpanel" aria-labelledby="tab-checker">
      <div className="mc-warnings-grid">
        <div className="mc-wall-col">
          <ShelfWall
            t={t} lang={lang} country={cabinet.country} people={db ? cabinet.people : (preview?.people ?? [])}
            activePerson={db ? cabinet.activePerson : (preview?.activePerson ?? cabinet.activePerson)}
            brands={p.switchingCountry ? [] : cabinet.selectedBrandsList} previewNames={preview?.brandNames}
            dosesByKey={cabinet.dosesByKey} swaps={checkResult.swaps}
            highlightKeys={showFindingsHero && activeFinding ? activeFinding.brandKeys : []}
            focusIngredients={showFindingsHero ? focusIngredients : []}
            linkTag={showFindingsHero && activeFinding ? findingLinkTag(activeFinding, lang, cabinet.country) : ''}
            linkId={activeFinding?.id ?? 'none'} answerSource={answerSource} disabled={!db} switching={Boolean(p.switchingCountry)}
            onSelectPerson={cabinet.selectPerson} onChangeDose={cabinet.setBrandDose} onRemoveBrand={cabinet.removeBrand}
            onApplySwap={p.onApplySwap} onFocusSearch={() => document.getElementById('brand-search-input')?.focus()}
          />
        </div>
        <WarningsRightColumn props={p} findings={findings} activeFinding={activeFinding} isChecking={isChecking} aiLoading={opinion.loading} aiOutcome={opinion.outcome} itemCount={items.length} liveAiBrands={liveAiBrands} aiDisabled={tooMany || items.length < 2} heroOwnsAskBtn={heroOwnsAskBtn} onSelectFinding={setSelectedId} onAskAi={askAndScroll} onTryNote={onTryNote} />
      </div>
      <WarningsAddBar t={t} lang={lang} db={db} cabinet={cabinet} searchSeed={p.searchSeed} sampleNonce={sampleNonce} />
      {p.renderIntroRow?.(<WarningsFoodsRow props={p} />, onTryNote, showFindingsHero)}
      <WarningsBelowFold props={p} opinion={opinion} items={items} tooMany={tooMany} liveAiBrands={liveAiBrands} heroOwnsAskBtn={heroOwnsAskBtn} isChecking={isChecking} showFindingsHero={showFindingsHero} activeFindingId={activeFinding?.id ?? null} onSelectFinding={setSelectedId} />
    </div>
  );
}
