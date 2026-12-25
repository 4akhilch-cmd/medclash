// Effects that keep the check result, timetable and brand cache in sync with the selected cabinet.
import { startTransition, useEffect } from 'react';
import { brandSig } from '../checkStatus';
import { extractRawCabinetBrandKeys, parseCabinetHash } from '../shareHash';
import type { MedClashWorkerClient } from '../workerClient';
import { EMPTY_CHECK, type CabinetState } from './useCabinetState';

export function useCabinetChecks(db: MedClashWorkerClient | null, cabinet: CabinetState): void {
  const {
    foods, brandByKey, activePerson, selectedBrandKeys, selectedFoodKeys,
    setAllBrands, setLastSwapDiff, setActivePerson, setSelectedBrandKeys, setSelectedFoodKeys,
    setDosesByKey, setFailedBrands, recordCheck, setFailedFor, setTimetable, lastCheckedSigRef, lastTimetableSigRef,
  } = cabinet;

  // A pasted/edited `#cabinet=` link replaces the current cabinet.
  useEffect(() => {
    if (!db) return;
    const onHashChange = () => {
      void (async () => {
        const rawKeys = extractRawCabinetBrandKeys(window.location.hash);
        const extRes = rawKeys.length > 0 ? await db.ensureExtBrands(rawKeys) : { brands: [], failed: [] };
        const fullBrands = await db.getAllBrands();
        const parsed = parseCabinetHash(
          window.location.hash,
          fullBrands.map((b) => b.key),
          foods.map((f) => f.key)
        );
        if (!parsed && extRes.failed.length === 0) return;
        setAllBrands(fullBrands);
        setFailedBrands(extRes.failed);
        setLastSwapDiff(null);
        setActivePerson('Custom');
        setSelectedBrandKeys(parsed?.brandKeys ?? []);
        setSelectedFoodKeys(parsed?.foodKeys ?? []);
        setDosesByKey({});
      })();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [db, foods, setAllBrands, setFailedBrands, setLastSwapDiff, setActivePerson, setSelectedBrandKeys, setSelectedFoodKeys, setDosesByKey]);

  // Fetch brand details for selected keys that are not in the cached list yet.
  useEffect(() => {
    if (!db || selectedBrandKeys.length === 0) return;
    const missing = selectedBrandKeys.filter((k) => !brandByKey.has(k));
    if (missing.length === 0) return;
    let cancelled = false;
    void db.getBrandsByKeys(missing).then((fetched) => {
      if (cancelled || fetched.length === 0) return;
      setAllBrands((prev) => {
        const seen = new Set(prev.map((b) => b.key));
        return [...prev, ...fetched.filter((b) => !seen.has(b.key) && seen.add(b.key))];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [db, selectedBrandKeys, brandByKey, setAllBrands]);

  // Re-run the clash check when the cabinet or active person changes.
  useEffect(() => {
    if (!db) return;
    if (selectedBrandKeys.length === 0) {
      lastCheckedSigRef.current = '';
      recordCheck(EMPTY_CHECK, '');
      return;
    }
    const sig = brandSig(activePerson, selectedBrandKeys, selectedFoodKeys);
    if (sig === lastCheckedSigRef.current) return;
    lastCheckedSigRef.current = sig;
    let cancelled = false;
    let settled = false;
    const finish = (apply: () => void) => {
      settled = true;
      if (!cancelled) startTransition(apply);
    };
    db.checkCabinet(selectedBrandKeys, selectedFoodKeys, activePerson).then(
      (res) => finish(() => recordCheck(res, sig)),
      () => finish(() => setFailedFor(sig))
    );
    return () => {
      cancelled = true;
      // An abandoned check must be allowed to run again for the same cabinet.
      if (!settled && lastCheckedSigRef.current === sig) lastCheckedSigRef.current = '';
    };
  }, [db, activePerson, selectedBrandKeys, selectedFoodKeys, lastCheckedSigRef, recordCheck, setFailedFor]);

  // Rebuild the daily timetable when the person or cabinet changes (deferred slightly on first paint).
  useEffect(() => {
    if (!db) return;
    if (selectedBrandKeys.length === 0) {
      lastTimetableSigRef.current = '';
      setTimetable(null);
      return;
    }
    const sig = `${activePerson}|${selectedBrandKeys.join(',')}`;
    if (sig === lastTimetableSigRef.current) return;
    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      lastTimetableSigRef.current = sig;
      void db.buildDailyTimetable(activePerson, selectedBrandKeys).then((tt) => {
        if (!cancelled) startTransition(() => setTimetable(tt));
      });
    };
    const timer = window.setTimeout(run, lastTimetableSigRef.current ? 0 : 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [db, activePerson, selectedBrandKeys, lastTimetableSigRef, setTimetable]);
}
