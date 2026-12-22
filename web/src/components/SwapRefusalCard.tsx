import { swapRefusalText, type SwapRefusal } from '../clinicalSafety';
import type { Lang } from '../i18n';

interface SwapRefusalCardProps {
  refusal: SwapRefusal;
  heading: string;
  lang?: Lang;
  showRule?: boolean;
}

/** Shown instead of swap suggestions when queries/high_risk_cabinet.cypher flags the cabinet. */
export function SwapRefusalCard({ refusal, heading, lang = 'en', showRule = false }: SwapRefusalCardProps) {
  return (
    <div className="swaps-section swap-refusal" role="note" data-testid="swap-refusal">
      <h2 className="swaps-heading">{heading}</h2>
      <p className="swap-refusal-text">{swapRefusalText(refusal, lang)}</p>
      {showRule && (
        <p className="swap-refusal-source hood-only">
          Rule: <code>queries/high_risk_cabinet.cypher</code>
        </p>
      )}
    </div>
  );
}
