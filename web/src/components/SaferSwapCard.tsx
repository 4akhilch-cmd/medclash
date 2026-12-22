import { ArrowRight, ArrowRightLeft, Sparkles } from 'lucide-react';
import { STRINGS, localizeSwapReason, type Lang } from '../i18n';
import type { SaferSwapItem } from '../types';
import { QueryDetails } from './QueryDetails';

interface SaferSwapCardProps {
  swap: SaferSwapItem;
  onApplySwap: (oldKey: string, newKey: string) => void;
  lang?: Lang;
}

export function SaferSwapCard({ swap, onApplySwap, lang = 'en' }: SaferSwapCardProps) {
  const t = STRINGS[lang];

  return (
    <article className="swap-card">
      <div className="swap-header">
        <span className="swap-pill">
          <Sparkles size={13} aria-hidden="true" />
          {t.swapBadge}
        </span>
        <span className="swap-condition">{swap.condition}</span>
      </div>

      <div className="swap-headline">
        <span className="swap-from">{swap.forBrand}</span>
        <ArrowRight size={15} className="swap-arrow" aria-hidden="true" />
        <span className="swap-to">{swap.swapBrand}</span>
      </div>

      <p className="swap-reason">{localizeSwapReason(swap, lang)}</p>

      <div className="swap-actions">
        <button
          type="button"
          className="swap-apply-btn"
          onClick={() => onApplySwap(swap.forBrandKey, swap.swapBrandKey)}
        >
          <ArrowRightLeft size={14} aria-hidden="true" />
          {t.trySwapBtn}
        </button>
        <QueryDetails t={t} cypher={swap.cypher} querySource={swap.querySource} params={swap.params} />
      </div>
    </article>
  );
}
