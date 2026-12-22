// Applying a safer swap (with before/after diff) and the Judge Mode "Apply swap" demo.
import { useCallback, useEffect, useRef } from 'react';
import type { ResultsTab } from '../appTypes';
import { brandSig } from '../checkStatus';
import type { MedClashWorkerClient } from '../workerClient';
import type { CabinetState } from './useCabinetState';

function revealSwapResult(): void {
  requestAnimationFrame(() => {
    const banner = document.querySelector('[data-testid="swap-diff-banner"]');
    if (banner) banner.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

export function useSwap(
  db: MedClashWorkerClient | null,
  cabinet: CabinetState,
  setActiveTab: (tab: ResultsTab) => void,
  onSwapApplied: () => void
) {
  const {
    checkResult, selectedBrandKeys, selectedFoodKeys, brandByKey, selectPerson,
    setActivePerson, setSelectedBrandKeys, recordCheck, setLastSwapDiff,
  } = cabinet;

  const applySwap = useCallback(
    (oldKey: string, newKey: string) => {
      if (!db) return;
      const beforeClashes = checkResult.clashes.length;
      const nextKeys = selectedBrandKeys.filter((k) => k !== oldKey);
      if (!nextKeys.includes(newKey)) nextKeys.push(newKey);

      setActivePerson('Custom');
      setSelectedBrandKeys(nextKeys);

      void db.checkCabinet(nextKeys, selectedFoodKeys).then((afterCheck) => {
        recordCheck(afterCheck, brandSig('Custom', nextKeys, selectedFoodKeys));
        setLastSwapDiff({
          oldKey,
          newKey,
          fromBrand: brandByKey.get(oldKey)?.name ?? oldKey,
          toBrand: brandByKey.get(newKey)?.name ?? newKey,
          beforeClashes,
          afterClashes: afterCheck.clashes.length,
          elapsedMs: afterCheck.elapsedMs,
        });
        onSwapApplied();
        revealSwapResult();
      });
    },
    [db, checkResult.clashes.length, selectedBrandKeys, selectedFoodKeys, brandByKey, onSwapApplied,
      setActivePerson, setSelectedBrandKeys, recordCheck, setLastSwapDiff]
  );

  // Judge Mode "Apply swap": a refused cabinet (e.g. Grandpa: ARB + diuretic) has no swaps, so the
  // demo switches to Dad (clopidogrel + omeprazole) and applies his first swap once it is computed.
  const pendingSwapDemoRef = useRef(false);

  const runSwapDemo = useCallback(() => {
    setActiveTab('checker');
    const firstSwap = checkResult.swaps[0];
    if (firstSwap) {
      applySwap(firstSwap.forBrandKey, firstSwap.swapBrandKey);
      return;
    }
    pendingSwapDemoRef.current = true;
    selectPerson('Dad');
  }, [setActiveTab, checkResult.swaps, applySwap, selectPerson]);

  useEffect(() => {
    const firstSwap = checkResult.swaps[0];
    if (!pendingSwapDemoRef.current || !firstSwap) return;
    pendingSwapDemoRef.current = false;
    applySwap(firstSwap.forBrandKey, firstSwap.swapBrandKey);
  }, [checkResult, applySwap]);

  return { applySwap, runSwapDemo };
}
