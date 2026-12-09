import { useState } from 'react';
import { ArrowRightLeft, Code2, Sparkles } from 'lucide-react';
import { STRINGS, localizeSwapReason, type Lang } from '../i18n';
import type { SaferSwapItem } from '../types';

interface SaferSwapCardProps {
  swap: SaferSwapItem;
  onApplySwap: (oldKey: string, newKey: string) => void;
  lang?: Lang;
}

export function SaferSwapCard({ swap, onApplySwap, lang = 'en' }: SaferSwapCardProps) {
  const [showCypher, setShowCypher] = useState(false);
  const t = STRINGS[lang];

  return (
    <article className="swap-card">
      <div className="swap-header">
        <span className="swap-pill">
          <Sparkles size={13} />
          {t.swapBadge}
        </span>
        <span className="swap-condition">{swap.condition}</span>
      </div>

      <div className="swap-headline">
        <span className="swap-from">{swap.forBrand}</span>
        <ArrowRightLeft size={15} className="swap-arrow" />
        <span className="swap-to">{swap.swapBrand}</span>
      </div>

      <p className="swap-reason">{localizeSwapReason(swap, lang)}</p>

      <div className="swap-actions">
        <button
          type="button"
          className="swap-apply-btn"
          onClick={() => onApplySwap(swap.forBrandKey, swap.swapBrandKey)}
        >
          <ArrowRightLeft size={14} />
          {t.trySwapBtn}
        </button>
        <button
          type="button"
          className="cypher-toggle-btn"
          onClick={() => setShowCypher((s) => !s)}
          aria-expanded={showCypher}
        >
          <Code2 size={14} />
          {showCypher ? t.hideCypher : t.showCypher}
        </button>
      </div>

      {showCypher && (
        <div className="cypher-drawer">
          <div className="cypher-drawer-bar">
            <span className="cypher-file">{swap.querySource} (NOT EXISTS filter)</span>
          </div>
          <pre className="cypher-code">{swap.cypher}</pre>
          <div className="cypher-params">
            <span className="params-label">Params:</span>
            <code>{JSON.stringify(swap.params)}</code>
          </div>
        </div>
      )}
    </article>
  );
}
