// Symbol for a pair outcome, so the outcomes differ without colour. The words next to it carry the meaning.
import type { PairState } from '../pairMatrix';

const MARKS: Record<PairState, string> = { major: '!!', moderate: '!', none: '–', limited: '?' };

export function CoverageMark({ state }: { state: PairState }) {
  return (
    <span className="pm-mark" aria-hidden="true">
      {MARKS[state]}
    </span>
  );
}
