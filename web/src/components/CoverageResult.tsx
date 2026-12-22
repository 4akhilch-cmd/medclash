// One pair's outcome: symbol and words, plus why it clashes or why it could not be checked.
import { pairDetail, pairStateLabel } from '../coverageDetail';
import type { CoverageStrings } from '../i18n/coverage';
import type { PairCell } from '../pairMatrix';
import { CoverageMark } from './CoverageMark';

export function CoverageResult({ cell, s }: { cell: PairCell; s: CoverageStrings }) {
  const detail = pairDetail(cell, s);
  return (
    <>
      <span className="pm-state">
        <CoverageMark state={cell.state} />
        {pairStateLabel(cell, s)}
      </span>
      {detail && <span className="pm-detail">{detail}</span>}
    </>
  );
}
