// Every medicine pair in the cabinet, including the ones we could not check properly.
import { useMemo } from 'react';
import type { SwapRefusal } from '../clinicalSafety';
import { useDocumentLang } from '../coverageLang';
import { COVERAGE_STRINGS } from '../i18n/coverage';
import { buildPairMatrix } from '../pairMatrix';
import type { BrandSummary, ClashItem } from '../types';
import { useDismissable } from '../useDismissable';
import { CoverageList } from './CoverageList';
import { CoverageTable } from './CoverageTable';
import '../styles/coverage.css';

interface PairMatrixProps {
  brands: BrandSummary[];
  clashes: ClashItem[];
  swapRefusal?: SwapRefusal | null;
}

export function PairMatrix({ brands, clashes, swapRefusal = null }: PairMatrixProps) {
  const s = COVERAGE_STRINGS[useDocumentLang()];
  const m = useMemo(
    () => buildPairMatrix(brands, clashes, swapRefusal),
    [brands, clashes, swapRefusal]
  );
  // Show gaps without a click, unless the cabinet is so large that the pairs would bury the page.
  const gapsInSmallCabinet = m.counts.limited > 0 && m.counts.total <= 15;
  const { isOpen, setContainer, summaryProps } = useDismissable<HTMLDetailsElement, HTMLElement>({
    defaultOpen: gapsInSmallCabinet,
  });
  if (m.brands.length < 2) return null;
  return (
    <details ref={setContainer} className="pair-matrix" data-testid="pair-matrix" open={isOpen}>
      <summary {...summaryProps}>{s.summary(m.counts)}</summary>
      <p className="pm-caption">{s.caption}</p>
      <CoverageTable m={m} s={s} />
      <CoverageList pairs={m.pairs} s={s} />
    </details>
  );
}
