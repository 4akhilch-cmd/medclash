// The second line under a pair's outcome: the clash kinds, or the ingredients we have no data for.
import type { CoverageStrings } from './i18n/coverage';
import type { PairCell } from './pairMatrix';

export function pairDetail(cell: PairCell, s: CoverageStrings): string {
  if (cell.state === 'limited') return s.noDataFor(cell.unknown.join(', '));
  return cell.types.map((type) => s.clashType[type]).join(', ');
}
