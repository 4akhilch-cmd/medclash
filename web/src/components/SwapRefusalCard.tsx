import { swapRefusalText, type SwapRefusal } from '../clinicalSafety';

interface SwapRefusalCardProps {
  refusal: SwapRefusal;
  heading: string;
}

/** Shown instead of swap suggestions when queries/high_risk_cabinet.cypher flags the cabinet. */
export function SwapRefusalCard({ refusal, heading }: SwapRefusalCardProps) {
  return (
    <div className="swaps-section swap-refusal" role="note" data-testid="swap-refusal">
      <h2 className="swaps-heading">{heading}</h2>
      <p className="swap-refusal-text">{swapRefusalText(refusal)}</p>
      <p className="swap-refusal-source hood-only">
        Rule: <code>queries/high_risk_cabinet.cypher</code>
      </p>
    </div>
  );
}
