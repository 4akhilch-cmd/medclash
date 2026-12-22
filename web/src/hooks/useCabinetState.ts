// Cabinet state: household, selected brands/foods, check result, timetable, and the simple edit handlers.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { SwapDiff } from '../appTypes';
import { brandSig, checkStatus } from '../checkStatus';
import { detectDefaultCountry } from '../country';
import type { BrandSummary, CountryCode, FoodItem, PersonItem, TimetableResult } from '../types';
import type { CheckCabinetResult } from '../workerClient';
import type { BootEvent } from './useEngineBoot';

export const EMPTY_CHECK: CheckCabinetResult = { clashes: [], swaps: [], elapsedMs: 0 };

function severityMap(clashes: CheckCabinetResult['clashes']): Map<string, 'major' | 'moderate'> {
  const out = new Map<string, 'major' | 'moderate'>();
  for (const c of clashes) {
    for (const bk of c.brandKeys) {
      if (out.get(bk) !== 'major') out.set(bk, c.severity);
    }
  }
  return out;
}

export function useCabinetState() {
  const [allBrands, setAllBrands] = useState<BrandSummary[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [people, setPeople] = useState<PersonItem[]>([]);
  const [country, setCountry] = useState<CountryCode>(() => detectDefaultCountry());
  const [checkResult, setCheckResult] = useState<CheckCabinetResult>(EMPTY_CHECK);
  const [checkedFor, setCheckedFor] = useState('');
  const [failedFor, setFailedFor] = useState('');
  const [timetable, setTimetable] = useState<TimetableResult | null>(null);
  const [activePerson, setActivePerson] = useState<string>('Mom');
  const [selectedBrandKeys, setSelectedBrandKeys] = useState<string[]>([]);
  const [selectedFoodKeys, setSelectedFoodKeys] = useState<string[]>([]);
  const [lastSwapDiff, setLastSwapDiff] = useState<SwapDiff | null>(null);
  const lastCheckedSigRef = useRef<string>('');
  const lastTimetableSigRef = useRef<string>('');

  const brandByKey = useMemo(() => new Map(allBrands.map((b) => [b.key, b])), [allBrands]);
  const clashingBrandKeys = useMemo(() => severityMap(checkResult.clashes), [checkResult.clashes]);
  const majorCount = checkResult.clashes.filter((c) => c.severity === 'major').length;
  const moderateCount = checkResult.clashes.length - majorCount;
  const selectedBrandsList = useMemo(
    () => selectedBrandKeys.map((k) => brandByKey.get(k)).filter((b): b is BrandSummary => Boolean(b)),
    [selectedBrandKeys, brandByKey]
  );
  const selectedFoodsList = useMemo(
    () => foods.filter((f) => selectedFoodKeys.includes(f.key)),
    [foods, selectedFoodKeys]
  );

  /** Stores a result together with the cabinet it was computed for. */
  const recordCheck = useCallback((result: CheckCabinetResult, sig: string) => {
    setCheckResult(result);
    setCheckedFor(sig);
    setFailedFor('');
  }, []);

  /** Applies the first boot payload (default household, or a cabinet restored from the URL hash). */
  const applyBoot = useCallback((e: BootEvent) => {
    const { boot, hash } = e;
    setFoods(boot.foods);
    setPeople(boot.people);
    if (hash) {
      setAllBrands(hash.brandsList);
      if (!hash.parsed) return;
      lastCheckedSigRef.current = brandSig('Custom', hash.parsed.brandKeys, hash.parsed.foodKeys);
      setActivePerson('Custom');
      setSelectedBrandKeys(hash.parsed.brandKeys);
      setSelectedFoodKeys(hash.parsed.foodKeys);
      recordCheck(hash.check, lastCheckedSigRef.current);
      return;
    }
    lastCheckedSigRef.current = brandSig(boot.initialPerson, boot.initialBrandKeys, []);
    lastTimetableSigRef.current = boot.initialTimetable
      ? `${boot.initialPerson}|${boot.initialBrandKeys.join(',')}`
      : '';
    setAllBrands(boot.initialBrands);
    setActivePerson(boot.initialPerson);
    setSelectedBrandKeys(boot.initialBrandKeys);
    recordCheck(boot.initialCheck, lastCheckedSigRef.current);
    setTimetable(boot.initialTimetable);
  }, [recordCheck]);

  const loadPerson = useCallback((person: PersonItem) => {
    setActivePerson(person.name);
    setSelectedBrandKeys(person.brands.map((b) => b.key));
    setSelectedFoodKeys([]);
  }, []);

  const selectPerson = useCallback(
    (personName: string) => {
      setLastSwapDiff(null);
      setActivePerson(personName);
      if (personName === 'Custom') {
        setSelectedBrandKeys([]);
        setSelectedFoodKeys([]);
        return;
      }
      const person = people.find((p) => p.name === personName);
      if (person) loadPerson(person);
    },
    [people, loadPerson]
  );

  const markCustom = useCallback(() => {
    setLastSwapDiff(null);
    setActivePerson('Custom');
  }, []);

  const addBrand = useCallback(
    (brand: BrandSummary) => {
      markCustom();
      setSelectedBrandKeys((prev) => (prev.includes(brand.key) ? prev : [...prev, brand.key]));
    },
    [markCustom]
  );

  const addBrands = useCallback(
    (brands: BrandSummary[]) => {
      if (brands.length === 0) return;
      markCustom();
      setSelectedBrandKeys((prev) => [...prev, ...brands.map((b) => b.key).filter((k, i, a) => !prev.includes(k) && a.indexOf(k) === i)]);
    },
    [markCustom]
  );

  const removeBrand = useCallback(
    (key: string) => {
      markCustom();
      setSelectedBrandKeys((prev) => prev.filter((k) => k !== key));
    },
    [markCustom]
  );

  const toggleFood = useCallback((key: string) => {
    setLastSwapDiff(null);
    setSelectedFoodKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, []);

  const clearCabinet = useCallback(() => {
    setActivePerson('Custom');
    setSelectedBrandKeys([]);
    setSelectedFoodKeys([]);
  }, []);

  const loadDemoCabinet = useCallback((brandKey: string, foodKey: string) => {
    setActivePerson('Custom');
    setSelectedBrandKeys([brandKey]);
    setSelectedFoodKeys([foodKey]);
  }, []);

  const undoSwap = useCallback(() => {
    if (!lastSwapDiff) return;
    const { oldKey, newKey } = lastSwapDiff;
    setSelectedBrandKeys((prev) => {
      const next = prev.filter((k) => k !== newKey);
      return next.includes(oldKey) ? next : [...next, oldKey];
    });
    setLastSwapDiff(null);
  }, [lastSwapDiff]);

  return {
    allBrands, setAllBrands, foods, setFoods, people, setPeople, country, setCountry,
    checkResult, recordCheck, setFailedFor,
    status: checkStatus(
      selectedBrandKeys.length,
      brandSig(activePerson, selectedBrandKeys, selectedFoodKeys),
      checkedFor,
      failedFor
    ),
    timetable, setTimetable, activePerson, setActivePerson,
    selectedBrandKeys, setSelectedBrandKeys, selectedFoodKeys, setSelectedFoodKeys,
    lastSwapDiff, setLastSwapDiff, lastCheckedSigRef, lastTimetableSigRef,
    brandByKey, clashingBrandKeys, majorCount, moderateCount, selectedBrandsList, selectedFoodsList,
    applyBoot, loadPerson, selectPerson, addBrand, addBrands, removeBrand, toggleFood, clearCabinet,
    loadDemoCabinet, undoSwap,
  };
}

export type CabinetState = ReturnType<typeof useCabinetState>;
