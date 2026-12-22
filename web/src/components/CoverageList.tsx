// Small-screen view: the same pairs grouped by outcome, clashes first, then the gaps.
import type { CoverageStrings } from '../i18n/coverage';
import type { PairCell, PairState } from '../pairMatrix';
import { CoverageGroup } from './CoverageGroup';

const ORDER: PairState[] = ['major', 'moderate', 'limited', 'none'];

export function CoverageList({ pairs, s }: { pairs: PairCell[]; s: CoverageStrings }) {
  return (
    <div className="pm-list">
      {ORDER.map((state) => {
        const group = pairs.filter((p) => p.state === state);
        return group.length > 0 ? <CoverageGroup key={state} state={state} pairs={group} s={s} /> : null;
      })}
    </div>
  );
}
