// "Safer swaps" section: closed by default, because asking a pharmacist comes before changing a medicine.
import { CaretDown } from '@phosphor-icons/react';
import type { Lang, UiStrings } from '../i18n';
import type { SaferSwapItem } from '../types';
import { useDismissable } from '../useDismissable';
import { SaferSwapCard } from './SaferSwapCard';

interface SwapsSectionProps {
  t: UiStrings;
  lang: Lang;
  swaps: SaferSwapItem[];
  onApplySwap: (oldKey: string, newKey: string) => void;
}

const swapKey = (s: SaferSwapItem) => `${s.forBrandKey}-${s.swapBrandKey}`;

export function SwapsSection({ t, lang, swaps, onApplySwap }: SwapsSectionProps) {
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>();
  if (swaps.length === 0) return null;
  return (
    <details ref={setContainer} open={isOpen} className="swaps-section more-swaps-details" data-testid="more-swaps-details">
      <summary {...summaryProps} className="more-swaps-summary">
        <span>
          {t.swapsHeading} ({swaps.length})
        </span>
        <CaretDown size={15} weight="duotone" className="disclosure-chevron" aria-hidden="true" />
      </summary>
      <div className="swaps-grid more-swaps-grid">
        {swaps.map((swap) => (
          <SaferSwapCard key={swapKey(swap)} swap={swap} onApplySwap={onApplySwap} lang={lang} />
        ))}
      </div>
    </details>
  );
}
