// "Safer swaps" section: the top suggestion plus a collapsible list of more swaps.
import { ChevronDown } from 'lucide-react';
import type { Lang, UiStrings } from '../i18n';
import type { SaferSwapItem } from '../types';
import { SaferSwapCard } from './SaferSwapCard';

interface SwapsSectionProps {
  t: UiStrings;
  lang: Lang;
  swaps: SaferSwapItem[];
  onApplySwap: (oldKey: string, newKey: string) => void;
}

const swapKey = (s: SaferSwapItem) => `${s.forBrandKey}-${s.swapBrandKey}`;

export function SwapsSection({ t, lang, swaps, onApplySwap }: SwapsSectionProps) {
  const [first, ...rest] = swaps;
  if (!first) return null;
  return (
    <div className="swaps-section">
      <h2 className="swaps-heading">{t.swapsHeading}</h2>
      <div className="swaps-grid">
        <SaferSwapCard key={swapKey(first)} swap={first} onApplySwap={onApplySwap} lang={lang} />
      </div>
      {rest.length > 0 && (
        <details className="more-swaps-details" data-testid="more-swaps-details">
          <summary className="more-swaps-summary">
            <span>{t.moreSwapsToggle(rest.length)}</span>
            <ChevronDown size={14} className="disclosure-chevron" aria-hidden="true" />
          </summary>
          <div className="swaps-grid more-swaps-grid">
            {rest.map((swap) => (
              <SaferSwapCard key={swapKey(swap)} swap={swap} onApplySwap={onApplySwap} lang={lang} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
