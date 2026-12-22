// Body of the clash tab: booting / empty / no-clash states, or the clash cards with refusal and swaps.
import { CheckCircle2, Pill } from 'lucide-react';
import { groupClashes } from '../clashGroups';
import type { Lang, UiStrings } from '../i18n';
import { CLASH_CARD_STRINGS } from '../i18n/clashCard';
import type { ClashItem } from '../types';
import type { CabinetState } from '../hooks/useCabinetState';
import { CheckStatusCard } from './CheckStatusCard';
import { ClashCard } from './ClashCard';
import { PairMatrix } from './PairMatrix';
import { SwapRefusalCard } from './SwapRefusalCard';
import { SwapsSection } from './SwapsSection';

interface ClashResultsProps {
  t: UiStrings;
  lang: Lang;
  engineReady: boolean;
  cabinet: CabinetState;
  onApplySwap: (oldKey: string, newKey: string) => void;
}

function BootingCard({ t }: { t: UiStrings }) {
  return (
    <div className="empty-state-card" role="status">
      <div className="spinner" aria-hidden="true" />
      <h2>{t.loadingTitle}</h2>
      <p>{t.loadingBody}</p>
    </div>
  );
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

function NoClashCard({ t, cabinet }: Pick<ClashResultsProps, 't' | 'cabinet'>) {
  return (
    <div className="empty-state-card no-clash-card">
      <CheckCircle2 size={32} className="no-clash-icon" aria-hidden="true" />
      <h2>{t.noClashTitle}</h2>
      <p>{t.noClashBody(cabinet.selectedBrandKeys.length, cabinet.selectedFoodKeys.length)}</p>
      <p className="no-clash-note">{t.noClashNote}</p>
      <PairMatrix brands={cabinet.selectedBrandsList} clashes={[]} />
    </div>
  );
}

const hasRoomForDiagram = () => window.matchMedia('(min-width: 768px)').matches;

function ClashList({ clashes, lang }: { clashes: ClashItem[]; lang: Lang }) {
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
            whyOpen={idx === 0 && hasRoomForDiagram()}
          />
        ))}
      </div>
    </>
  );
}

export function ClashResults({ t, lang, engineReady, cabinet, onApplySwap }: ClashResultsProps) {
  const { clashes, swaps, swapRefusal } = cabinet.checkResult;
  if (!engineReady) return <BootingCard t={t} />;
  if (cabinet.selectedBrandKeys.length === 0) return <EmptyCabinetCard t={t} cabinet={cabinet} />;
  if (cabinet.status === 'failed') return <CheckStatusCard lang={lang} failed />;
  if (cabinet.status === 'checking' && clashes.length === 0) return <CheckStatusCard lang={lang} failed={false} />;
  if (clashes.length === 0) return <NoClashCard t={t} cabinet={cabinet} />;
  return (
    <>
      <ClashList clashes={clashes} lang={lang} />
      <PairMatrix brands={cabinet.selectedBrandsList} clashes={clashes} />
      {swapRefusal && <SwapRefusalCard refusal={swapRefusal} heading={t.swapRefusalHeading} />}
      <SwapsSection t={t} lang={lang} swaps={swaps} onApplySwap={onApplySwap} />
    </>
  );
}
