// Body of the clash tab: booting / empty / no-clash states, or the clash cards with refusal and swaps.
import { AlertTriangle, CheckCircle2, Pill } from 'lucide-react';
import type { BootStage } from '../bootPreview';
import { groupClashes } from '../clashGroups';
import type { Lang, UiStrings } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import { COVERAGE_STRINGS } from '../i18n/coverage';
import { buildPairMatrix } from '../pairMatrix';
import type { ClashItem, CountryCode } from '../types';
import type { CabinetState } from '../hooks/useCabinetState';
import { BootProgressCard } from './BootProgressCard';
import { CheckStatusCard } from './CheckStatusCard';
import { ClashCard } from './ClashCard';
import { PairMatrix } from './PairMatrix';
import { SwapRefusalCard } from './SwapRefusalCard';
import { TripleRiskCard } from './TripleRiskCard';
import { SwapsSection } from './SwapsSection';

interface ClashResultsProps {
  t: UiStrings;
  lang: Lang;
  engineReady: boolean;
  bootStage: BootStage;
  switchingCountry?: boolean;
  cabinet: CabinetState;
  showRule?: boolean;
  onApplySwap: (oldKey: string, newKey: string) => void;
}

function EmptyCabinetCard({ t, cabinet }: Pick<ClashResultsProps, 't' | 'cabinet'>) {
  const us = cabinet.country === 'us';
  return (
    <div className="empty-state-card">
      <Pill size={30} className="empty-icon" aria-hidden="true" />
      <h2>{t.emptyStateTitle}</h2>
      <p>{t.emptyStateDesc}</p>
      <div className="quick-demos">
        <button
          type="button"
          className="demo-pill"
          data-testid="demo-pill-1"
          onClick={() => cabinet.selectPerson(us ? 'Mom' : 'Grandpa')}
        >
          {us ? t.demoUsMom : t.demoGrandpa}
        </button>
        <button
          type="button"
          className="demo-pill"
          data-testid="demo-pill-2"
          onClick={() => cabinet.selectPerson(us ? 'Grandpa' : 'Mom')}
        >
          {us ? t.demoUsGrandpa : t.demoMom}
        </button>
        <button
          type="button"
          className="demo-pill"
          onClick={() => cabinet.loadDemoCabinet(us ? 'lipitor20' : 'atorva10', 'grapefruitjuice')}
        >
          {us ? t.demoUsLipitor : t.demoAtorva}
        </button>
      </div>
    </div>
  );
}

function NoClashCard({
  t,
  lang,
  cabinet,
  showRule,
}: Pick<ClashResultsProps, 't' | 'lang' | 'cabinet' | 'showRule'>) {
  const swapRefusal = cabinet.checkResult.swapRefusal ?? null;
  const matrix = buildPairMatrix(cabinet.selectedBrandsList, [], swapRefusal);
  const cov = COVERAGE_STRINGS[lang];
  const unchecked = matrix.counts.limited;
  return (
    <>
      <div className={`empty-state-card no-clash-card${unchecked > 0 ? ' has-unchecked' : ''}`}>
        {unchecked > 0 ? (
          <AlertTriangle size={32} className="no-clash-warn-icon" aria-hidden="true" />
        ) : (
          <CheckCircle2 size={32} className="no-clash-icon" aria-hidden="true" />
        )}
        <h2>{t.noClashTitle}</h2>
        <p>{t.noClashBody(cabinet.selectedBrandKeys.length, cabinet.selectedFoodKeys.length)}</p>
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
    </>
  );
}

const hasRoomForDiagram = () => window.matchMedia('(min-width: 768px)').matches;

function ClashList({ clashes, lang, country }: { clashes: ClashItem[]; lang: Lang; country: CountryCode }) {
  const groups = groupClashes(clashes);
  return (
    <>
      <h2 className="clashes-heading">{CLASH_CARD_STRINGS[lang].listHeading(clashes.length, groups.length)}</h2>
      <div className="clashes-list">
        {groups.map((group, idx) => (
          <ClashCard
            key={group.key}
            id={idx === 0 ? 'first-clash-card' : undefined}
            group={group}
            lang={lang}
            country={country}
            whyOpen={idx === 0 && hasRoomForDiagram()}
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
  onApplySwap,
}: ClashResultsProps) {
  const { clashes, swaps, swapRefusal, triple } = cabinet.checkResult;
  if (!engineReady) return <BootProgressCard country={cabinet.country} lang={lang} stage={bootStage} />;
  if (switchingCountry) return <CheckStatusCard lang={lang} failed={false} />;
  if (cabinet.selectedBrandKeys.length === 0) return <EmptyCabinetCard t={t} cabinet={cabinet} />;
  if (cabinet.status === 'failed') return <CheckStatusCard lang={lang} failed />;
  if (cabinet.status === 'checking' && clashes.length === 0) return <CheckStatusCard lang={lang} failed={false} />;
  if (clashes.length === 0) return <NoClashCard t={t} lang={lang} cabinet={cabinet} showRule={showRule} />;
  return (
    <>
      {triple && <TripleRiskCard risk={triple} sourceLabel={t.sourceLabel} lang={lang} />}
      <ClashList clashes={clashes} lang={lang} country={cabinet.country} />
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
    </>
  );
}
