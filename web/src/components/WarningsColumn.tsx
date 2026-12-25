// Warnings tab right column (hero / status cards) and unified Add bar.
import { LIMITS } from '../../api/_lib/schema';
import type { DoseMap } from '../doseOverrides';
import { materializePickedBrands } from '../extPick';
import type { buildWarningFindings } from '../findingsModel';
import type { CabinetState } from '../hooks/useCabinetState';
import type { Lang } from '../i18n';
import { BOOT_PROGRESS_STRINGS } from '../i18n/bootProgress';
import { FORMULARY_STRINGS } from '../i18n/formulary';
import { EMPTY_NUTRIENT_TOTALS } from '../nutrientTotals';
import type { OpinionOutcome } from '../secondOpinionClient';
import { formatBrandsForAi } from '../secondOpinionNames';
import type { BrandSummary } from '../types';
import { useMemo } from 'react';
import { BootProgressCard } from './BootProgressCard';
import { BrandSearch } from './BrandSearch';
import { CheckStatusCard, FailedBrandsBanner } from './CheckStatusCard';
import { EmptyCabinetCard, NoClashCard } from './ClashResults';
import { SafeSuspense } from './CrashGuard';
import { LazyStripScanner } from './lazy';
import { LoadingHint } from './LoadingHint';
import { NutrientTotalsCard } from './NutrientTotalsCard';
import { PasteListDrawer } from './PasteListDrawer';
import type { ResultsPanelProps } from './ResultsPanel';
import { WarningsHero } from './WarningsHero';

export function useCabinetOpinionData(cabinet: CabinetState, lang: Lang) {
  const { country, selectedBrandsList: brands, selectedFoodsList: foods } = cabinet;
  return useMemo(
    () => ({
      request: { country, lang, brands: formatBrandsForAi(brands), foods: foods.map((f) => f.name) },
      items: [
        ...brands.map((b) => ({ key: `b:${b.key}`, name: b.name })),
        ...foods.map((f) => ({ key: `f:${f.key}`, name: f.name })),
      ],
      tooMany: brands.length > LIMITS.brands || foods.length > LIMITS.foods,
    }),
    [country, lang, brands, foods]
  );
}

export function WarningsAddBar({
  t, lang, db, cabinet, searchSeed, sampleNonce,
}: Pick<ResultsPanelProps, 't' | 'lang' | 'db' | 'cabinet' | 'searchSeed'> & { sampleNonce: number }) {
  if (!db) {
    return (
      <div className="mc-add-bar mc-add-boot" role="status">
        <span className="boot-spinner" aria-hidden="true" />
        <span>{BOOT_PROGRESS_STRINGS[lang].searchLoading}</span>
      </div>
    );
  }
  const pick = (brands: BrandSummary[], apply: (added: BrandSummary[]) => void) => {
    void materializePickedBrands(db, brands).then(({ added, failed }) => {
      if (added.length > 0) apply(added);
      if (failed.length > 0) cabinet.setFailedBrands(failed);
    });
  };
  const photoSlot = (
    <SafeSuspense fallback={<LoadingHint label="Loading scanner" />}>
      <LazyStripScanner db={db} selectedKeys={cabinet.selectedBrandKeys} onAddBrands={(bs) => pick(bs, cabinet.addBrands)} strings={t.scanner} country={cabinet.country} lang={lang} />
    </SafeSuspense>
  );
  const pasteSlot = (
    <PasteListDrawer db={db} selectedKeys={cabinet.selectedBrandKeys} lang={lang} country={cabinet.country} onAddBrands={(bs) => pick(bs, cabinet.addBrands)} sampleNonce={sampleNonce} replacesSample={cabinet.activePerson !== 'Custom'} onAddNote={(bs: BrandSummary[], doses: DoseMap) => pick(bs, (a) => cabinet.addFromNote(a, doses))} />
  );
  return (
    <BrandSearch
      key={cabinet.country} db={db} selectedKeys={cabinet.selectedBrandKeys}
      onAddBrand={(b) => pick([b], (a) => cabinet.addBrand(a[0]!))}
      meals={cabinet.meals} selectedMeals={cabinet.selectedMeals} onToggleMeal={cabinet.toggleMeal}
      lang={lang} country={cabinet.country} externalQuery={searchSeed} photoSlot={photoSlot} pasteSlot={pasteSlot}
    />
  );
}

interface RightColumnProps {
  props: ResultsPanelProps;
  findings: ReturnType<typeof buildWarningFindings>;
  activeFinding: ReturnType<typeof buildWarningFindings>[number] | null;
  isChecking: boolean;
  aiLoading: boolean;
  aiOutcome?: OpinionOutcome | null;
  itemCount?: number;
  liveAiBrands?: readonly BrandSummary[];
  aiDisabled: boolean;
  heroOwnsAskBtn: boolean;
  onSelectFinding: (id: string) => void;
  onAskAi: () => void;
  onTryNote?: () => void;
}

function LiveAiStatusCard({
  lang, brands, itemCount, loading, outcome,
}: {
  lang: Lang;
  brands: readonly BrandSummary[];
  itemCount: number;
  loading: boolean;
  outcome: OpinionOutcome | null | undefined;
}) {
  if (brands.length === 0) return null;
  const fs = FORMULARY_STRINGS[lang];
  const names = brands.map((b) => b.name).join(', ');
  const unmapped = [...new Set(brands.flatMap((b) => b.liveUnmapped ?? []))].join(', ');
  const text =
    itemCount < 2
      ? fs.aiNeedSecondItem(names, unmapped)
      : loading
        ? fs.aiCheckingUnmapped(names)
        : outcome?.kind === 'unavailable'
          ? fs.aiUnavailableUnmapped(names)
          : fs.aiFallbackBanner(names, unmapped);
  return (
    <div className="mc-state-card live-ai-status-card" role="status" data-testid="live-ai-status-card">
      <span className="mc-pill mc-pill-moderate">{fs.aiFallbackChip}</span>
      <p className="mc-state-desc">
        {loading && <span className="so-spinner" aria-hidden="true" />} {text}
      </p>
    </div>
  );
}

export function WarningsRightColumn(p: RightColumnProps) {
  const { props, findings, activeFinding, isChecking } = p;
  const { t, lang, db, cabinet } = props;
  if (!db) {
    return (
      <div className="mc-hero-col">
        <BootProgressCard country={cabinet.country} lang={lang} stage={props.bootStage} progress={props.bootProgress} />
      </div>
    );
  }
  if (props.switchingCountry) return <div className="mc-hero-col"><CheckStatusCard lang={lang} failed={false} /></div>;
  if (cabinet.selectedBrandKeys.length === 0) {
    return (
      <div className="mc-hero-col">
        {cabinet.failedBrands.length > 0 ? <CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} /> : <EmptyCabinetCard t={t} cabinet={cabinet} />}
      </div>
    );
  }
  if (cabinet.status === 'failed') return <div className="mc-hero-col"><CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} /></div>;
  if (isChecking && findings.length === 0) return <div className="mc-hero-col"><CheckStatusCard lang={lang} failed={false} /></div>;
  const nutrients = <NutrientTotalsCard nutrients={cabinet.checkResult.nutrients ?? EMPTY_NUTRIENT_TOTALS} lang={lang} />;
  if (!activeFinding) {
    return (
      <div className="mc-hero-col">
        {cabinet.failedBrands.length > 0 ? <CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} /> : null}
        <LiveAiStatusCard lang={lang} brands={p.liveAiBrands ?? []} itemCount={p.itemCount ?? 0} loading={p.aiLoading} outcome={p.aiOutcome} />
        {nutrients}
        {cabinet.failedBrands.length === 0 ? <NoClashCard t={t} lang={lang} cabinet={cabinet} showRule={Boolean(props.judgeMode)} /> : null}
      </div>
    );
  }
  return (
    <div className="mc-hero-col">
      <FailedBrandsBanner lang={lang} failedBrands={cabinet.failedBrands} />
      <WarningsHero
        findings={findings} activeFinding={activeFinding} activePerson={cabinet.activePerson} lang={lang}
        country={cabinet.country} aiLoading={p.aiLoading} aiDisabled={p.aiDisabled}
        askTestId={p.heroOwnsAskBtn ? 'so-ask' : undefined} compareOpen={props.compareOpen}
        onSelectFinding={p.onSelectFinding} onAskAi={p.onAskAi} onSeeWhy={() => props.onSelectTab('explorer')}
        onToggleCompare={props.onToggleCompare} onTryNote={p.onTryNote}
      />
      {nutrients}
    </div>
  );
}
