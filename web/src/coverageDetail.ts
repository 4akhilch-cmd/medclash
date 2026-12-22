// Labels and second-line detail for a pair's outcome (clash kinds, missing data, or swap-refused high-risk).
import type { CoverageStrings } from './i18n/coverage';
import type { PairCell } from './pairMatrix';

export function pairStateLabel(cell: PairCell, s: CoverageStrings): string {
  if (cell.state === 'limited' && cell.unknown.length === 0 && cell.refused.length > 0) {
    return s.refusedState;
  }
  return s.state[cell.state];
}

export function pairDetail(cell: PairCell, s: CoverageStrings): string {
  if (cell.state === 'limited') {
    const parts: string[] = [];
    if (cell.unknown.length > 0) parts.push(s.noDataFor(cell.unknown.join(', ')));
    if (cell.refused.length > 0) parts.push(s.refusedFor(cell.refused.join(', ')));
    return parts.join(' · ');
  }
  return cell.types.map((type) => s.clashType[type]).join(', ');
}
