// All the pairs that share one outcome, under a heading with their count.
import { pairDetail } from '../coverageDetail';
import type { CoverageStrings } from '../i18n/coverage';
import type { PairCell, PairState } from '../pairMatrix';
import { CoverageMark } from './CoverageMark';

interface CoverageGroupProps {
  state: PairState;
  pairs: PairCell[];
  s: CoverageStrings;
}

export function CoverageGroup({ state, pairs, s }: CoverageGroupProps) {
  const allRefused =
    state === 'limited' && pairs.every((p) => p.unknown.length === 0 && p.refused.length > 0);
  const heading = allRefused ? s.refusedState : s.state[state];
  return (
    <section className={`pm-group pm-${state}`}>
      <h3>
        <CoverageMark state={state} />
        {heading} ({pairs.length})
      </h3>
      <ul>
        {pairs.map((cell) => (
          <li key={`${cell.a.key}+${cell.b.key}`}>
            <span className="pm-pair">
              {cell.a.name} + {cell.b.name}
            </span>
            <span className="pm-detail">{pairDetail(cell, s)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
