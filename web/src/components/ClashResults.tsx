// Detailed findings section below the Warnings hero: triple risk, all clash cards, pair coverage matrix, and swaps.
import { NUTRIENT_STRINGS } from '../i18n/nutrients';
import { Info, Pill, WarningCircle } from '@phosphor-icons/react';
import type { BootStage } from '../bootPreview';
import { groupClashes } from '../clashGroups';
import type { CabinetState } from '../hooks/useCabinetState';
import type { Lang, UiStrings } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { COVERAGE_STRINGS } from '../i18n/coverage';
import { buildPairMatrix } from '../pairMatrix';
import type { ClashItem, CountryCode } from '../types';
import { BootProgressCard } from './BootProgressCard';
import { BrainLoadCard } from './CabinetLoadCard';
import { CheckStatusCard } from './CheckStatusCard';
import { ClashCard } from './ClashCard';
import { PairMatrix } from './PairMatrix';
import { SwapRefusalCard } from './SwapRefusalCard';
import { SwapsSection } from './SwapsSection';
import { TripleRiskCard } from './TripleRiskCard';

interface ClashResultsProps {
  t: UiStrings;
  lang: Lang;
  engineReady: boolean;
  bootStage: BootStage;
  switchingCountry?: boolean;
  cabinet: CabinetState;
  showRule?: boolean;
  selectedFindingId?: string | null;
  onSelectFinding?: (id: string) => void;
  onApplySwap: (oldKey: string, newKey: string) => void;
}

export function EmptyCabinetCard({ t, cabinet }: Pick<ClashResultsProps, 't' | 'cabinet'>) {
  const us = cabinet.country === 'us';
  return (
    <div className="mc-state-card">
      <Pill size={32} weight="duotone" className="mc-state-icon" aria-hidden="true" />
      <h1 className="mc-state-heading">{t.emptyStateTitle}</h1>
      <p className="mc-state-desc">{t.emptyStateDesc}</p>
      <div className="mc-quick-demos">
        <button
          type="button"
          className="mc-demo-pill"
          data-testid="demo-pill-1"
          onClick={() => cabinet.selectPerson(us ? 'Mom' : 'Grandpa')}
        >
          {us ? t.demoUsMom : t.demoGrandpa}
        </button>
        <button
          type="button"
          className="mc-demo-pill"
          data-testid="demo-pill-2"
          onClick={() => cabinet.selectPerson(us ? 'Grandpa' : 'Mom')}
        >
          {us ? t.demoUsGrandpa : t.demoMom}
        </button>
        <button
          type="button"
          className="mc-demo-pill"
          onClick={() => cabinet.loadDemoCabinet(us ? 'lipitor20' : 'atorva10', 'grapefruitjuice')}
        >
          {us ? t.demoUsLipitor : t.demoAtorva}
        </button>
      </div>
    </div>
  );
}

export function NoClashCard({
  t,
  lang,
  cabinet,
  showRule,
}: Pick<ClashResultsProps, 't' | 'lang' | 'cabinet' | 'showRule'>) {
  const swapRefusal = cabinet.checkResult.swapRefusal ?? null;
  const matrix = buildPairMatrix(cabinet.selectedBrandsList, [], swapRefusal);
  const cov = COVERAGE_STRINGS[lang];
  const unchecked = matrix.counts.limited;
  const overLimit = (cabinet.checkResult.nutrients?.over.length ?? 0) > 0;
  return (
    <div className="mc-no-clash-wrap">
      <div className={`mc-state-card no-clash-card${unchecked > 0 ? ' has-unchecked' : ''}`}>
        {unchecked > 0 ? (
          <WarningCircle size={34} weight="duotone" className="mc-warn-icon" aria-hidden="true" />
        ) : (
          <Info size={34} weight="duotone" className="mc-info-icon" aria-hidden="true" />
        )}
        <h1 className="mc-state-heading">{overLimit ? NUTRIENT_STRINGS[lang].noOtherClash : t.noClashTitle}</h1>
        {!overLimit && (
          <p className="mc-state-desc">
            {t.noClashBody(cabinet.selectedBrandKeys.length, cabinet.selectedFoodKeys.length)}
          </p>
        )}
        {unchecked > 0 && (
          <p className="no-clash-unchecked" data-testid="no-clash-unchecked">
            {cov.uncheckedNotice(unchecked, matrix.counts.total)}
          </p>
        )}
        <p className="no-clash-note">{t.noClashNote}</p>
        <PairMatrix brands={cabinet.selectedBrandsList} clashes={[]} swapRefusal={swapRefusal} />
      </div>
      {swapRefusal && (
        <SwapRefusalCard
          refusal={swapRefusal}
          heading={t.swapRefusalHeading}
          lang={lang}
          showRule={showRule}
        />
      )}
    </div>
  );
}

const hasRoomForDiagram = () =>
  typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches;

function ClashList({
  clashes,
  tripleCount,
  lang,
  country,
  selectedFindingId,
  onSelectFinding,
}: {
  clashes: ClashItem[];
  tripleCount: number;
  lang: Lang;
  country: CountryCode;
  selectedFindingId?: string | null;
  onSelectFinding?: (id: string) => void;
}) {
  const groups = groupClashes(clashes);
  // The warning above is not repeated here, unless it is the only one there is.
  const trimmed = groups.filter((g) => g.key !== selectedFindingId);
  const shownAbove = trimmed.length > 0 && trimmed.length < groups.length;
  const rest = shownAbove ? trimmed : groups;
  return (
    <>
      <h2 className="mc-section-heading">
        {CLASH_CARD_STRINGS[lang].listHeading(clashes.length + tripleCount, groups.length + tripleCount)}
      </h2>
      {shownAbove && <p className="mc-list-note">{CLASH_CARD_STRINGS[lang].firstShownAbove}</p>}
      <div className="clashes-list">
        {rest.map((group, idx) => (
          <ClashCard
            key={group.key}
            group={group}
            lang={lang}
            country={country}
            selected={selectedFindingId === group.key}
            whyOpen={idx === 0 && hasRoomForDiagram()}
            onSelect={onSelectFinding ? () => onSelectFinding(group.key) : undefined}
          />
        ))}
      </div>
    </>
  );
}

export function ClashResults({
  t,
  lang,
  engineReady,
  bootStage,
  switchingCountry = false,
  cabinet,
  showRule = false,
  selectedFindingId,
  onSelectFinding,
  onApplySwap,
}: ClashResultsProps) {
  const { clashes, swaps, swapRefusal, triple, brain } = cabinet.checkResult;
  if (!engineReady) return <BootProgressCard country={cabinet.country} lang={lang} stage={bootStage} />;
  if (switchingCountry) return <CheckStatusCard lang={lang} failed={false} />;
  if (cabinet.selectedBrandKeys.length === 0) return null;
  if (cabinet.status === 'failed') return <CheckStatusCard lang={lang} failed failedBrands={cabinet.failedBrands} />;
  if (cabinet.status === 'checking' && clashes.length === 0) return <CheckStatusCard lang={lang} failed={false} />;
  if (clashes.length === 0 && !triple && !brain) return null;

  const extraCount = (triple ? 1 : 0) + (brain ? 1 : 0);

  return (
    <div className="mc-details-section">
      {triple && (
        <TripleRiskCard
          risk={triple}
          sourceLabel={t.sourceLabel}
          lang={lang}
          selected={selectedFindingId === 'triple-kidney'}
          onSelect={onSelectFinding ? () => onSelectFinding('triple-kidney') : undefined}
        />
      )}
      {brain && (
        <BrainLoadCard
          load={brain}
          sourceLabel={t.sourceLabel}
          lang={lang}
          selected={selectedFindingId === 'brain-load'}
          onSelect={onSelectFinding ? () => onSelectFinding('brain-load') : undefined}
        />
      )}
      {clashes.length > 0 && (
        <ClashList
          clashes={clashes}
          tripleCount={extraCount}
          lang={lang}
          country={cabinet.country}
          selectedFindingId={selectedFindingId}
          onSelectFinding={onSelectFinding}
        />
      )}
      <PairMatrix brands={cabinet.selectedBrandsList} clashes={clashes} swapRefusal={swapRefusal ?? null} />
      {swapRefusal && (
        <SwapRefusalCard
          refusal={swapRefusal}
          heading={t.swapRefusalHeading}
          lang={lang}
          showRule={showRule}
        />
      )}
      <SwapsSection t={t} lang={lang} swaps={swaps} onApplySwap={onApplySwap} />
    </div>
  );
}
