// Body of the clash tab: booting / empty / no-clash states, or the clash cards with refusal and swaps.
import { CheckCircle2, Pill } from 'lucide-react';
import type { Lang, UiStrings } from '../i18n';
import type { CabinetState } from '../hooks/useCabinetState';
import { ClashCard } from './ClashCard';
import { SwapRefusalCard } from './SwapRefusalCard';
import { SwapsSection } from './SwapsSection';

interface ClashResultsProps {
  t: UiStrings;
  lang: Lang;
  engineReady: boolean;
  cabinet: CabinetState;
  onApplySwap: (oldKey: string, newKey: string) => void;
}

function BootingCard() {
  return (
    <div className="empty-state-card" role="status">
      <div className="spinner" aria-hidden="true" />
      <h2>Booting Relate WASM…</h2>
      <p>Loading the medicine knowledge graph into browser memory (100% local, zero API keys).</p>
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
    </div>
  );
}

export function ClashResults({ t, lang, engineReady, cabinet, onApplySwap }: ClashResultsProps) {
  const { clashes, swaps, swapRefusal } = cabinet.checkResult;
  if (!engineReady) return <BootingCard />;
  if (cabinet.selectedBrandKeys.length === 0) return <EmptyCabinetCard t={t} cabinet={cabinet} />;
  if (clashes.length === 0) return <NoClashCard t={t} cabinet={cabinet} />;
  return (
    <>
      <div className="clashes-list">
        {clashes.map((clash, idx) => (
          <ClashCard
            key={clash.id}
            id={idx === 0 ? 'first-clash-card' : undefined}
            clash={clash}
            lang={lang}
            showPlayButton={idx === 0}
          />
        ))}
      </div>
      {swapRefusal && <SwapRefusalCard refusal={swapRefusal} heading={t.swapRefusalHeading} />}
      <SwapsSection t={t} lang={lang} swaps={swaps} onApplySwap={onApplySwap} />
    </>
  );
}
