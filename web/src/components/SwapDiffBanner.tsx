// "Applied swap" banner with before/after clash counts and an Undo button.
import { ArrowCounterClockwise, ArrowRight, Sparkle } from '@phosphor-icons/react';
import type { SwapDiff } from '../appTypes';
import type { Lang } from '../i18n';

const COPY: Record<Lang, { applied: string; clashes: string; undo: string; rechecked: (ms: number) => string }> = {
  en: {
    applied: 'Applied swap:',
    clashes: 'Clashes:',
    undo: 'Undo',
    rechecked: (ms) => ` (re-checked in ${ms} ms)`,
  },
  hi: {
    applied: 'बदलाव लागू हुआ:',
    clashes: 'टकराव:',
    undo: 'पूर्ववत करें',
    rechecked: (ms) => ` (${ms} ms में दोबारा जाँचा गया)`,
  },
  te: {
    applied: 'మార్పు వర్తింపజేసాం:',
    clashes: 'ఘర్షణలు:',
    undo: 'వెనక్కి తీసుకోండి',
    rechecked: (ms) => ` (${ms} ms లో మళ్లీ తనిఖీ చేశాం)`,
  },
};

export function SwapDiffBanner({
  diff,
  onUndo,
  lang = 'en',
}: {
  diff: SwapDiff;
  onUndo: () => void;
  lang?: Lang;
}) {
  const c = COPY[lang];
  return (
    <div className="swap-diff-banner" data-testid="swap-diff-banner" role="status">
      <div className="swap-diff-main">
        <Sparkle size={18} weight="duotone" className="swap-diff-icon" aria-hidden="true" />
        <div>
          <strong>
            {c.applied} {diff.fromBrand}{' '}
            <ArrowRight size={14} weight="duotone" className="inline-arrow" aria-hidden="true" /> {diff.toBrand}
          </strong>
          <span className="swap-diff-counts">
            {c.clashes} <span className="count-before">{diff.beforeClashes}</span> →{' '}
            <span className="count-after">{diff.afterClashes}</span>
            <span className="hood-only">{c.rechecked(diff.elapsedMs)}</span>
          </span>
        </div>
      </div>
      <button type="button" className="swap-undo-btn" data-testid="swap-undo-btn" onClick={onUndo}>
        <ArrowCounterClockwise size={14} weight="duotone" aria-hidden="true" />
        {c.undo}
      </button>
    </div>
  );
}
