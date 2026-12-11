// "Applied swap" banner with before/after clash counts and an Undo button.
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import type { SwapDiff } from '../appTypes';

export function SwapDiffBanner({ diff, onUndo }: { diff: SwapDiff; onUndo: () => void }) {
  return (
    <div className="swap-diff-banner" data-testid="swap-diff-banner" role="status">
      <div className="swap-diff-main">
        <Sparkles size={16} className="swap-diff-icon" aria-hidden="true" />
        <div>
          <strong>
            Applied swap: {diff.fromBrand}{' '}
            <ArrowRight size={13} className="inline-arrow" aria-hidden="true" /> {diff.toBrand}
          </strong>
          <span className="swap-diff-counts">
            Clashes: <span className="count-before">{diff.beforeClashes}</span> →{' '}
            <span className="count-after">{diff.afterClashes}</span> (re-checked in {diff.elapsedMs} ms via
            Relate WASM)
          </span>
        </div>
      </div>
      <button type="button" className="swap-undo-btn" data-testid="swap-undo-btn" onClick={onUndo}>
        <RotateCcw size={13} aria-hidden="true" />
        Undo
      </button>
    </div>
  );
}
