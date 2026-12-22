// Cabinet state: household, selected brands/foods, session doses, check result, timetable, and edit handlers.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { SwapDiff } from '../appTypes';
import { brandSig, checkStatus } from '../checkStatus';
import { detectDefaultCountry } from '../country';
import {
  applyDoseOverridesToClashes,
  applyDoseOverridesToTimetable,
  type DoseMap,
} from '../doseOverrides';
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

function dosesFromPerson(person: PersonItem | undefined): DoseMap {
  if (!person) return {};
  const map: DoseMap = {};
  for (const b of person.brands) {
    map[b.key] = typeof b.dosesPerDay === 'number' && b.dosesPerDay > 0 ? b.dosesPerDay : null;
  }
  return map;
}

export function useCabinetState() {
  const [allBrands, setAllBrands] = useState<BrandSummary[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [people, setPeople] = useState<PersonItem[]>([]);
  const [country, setCountry] = useState<CountryCode>(() => detectDefaultCountry());
  const [rawCheckResult, setRawCheckResult] = useState<CheckCabinetResult>(EMPTY_CHECK);
  const [checkedFor, setCheckedFor] = useState('');
  const [failedFor, setFailedFor] = useState('');
  const [rawTimetable, setRawTimetable] = useState<TimetableResult | null>(null);
  const [activePerson, setActivePerson] = useState<string>('Mom');
  const [selectedBrandKeys, setSelectedBrandKeys] = useState<string[]>([]);
  const [selectedFoodKeys, setSelectedFoodKeys] = useState<string[]>([]);
  const [dosesByKey, setDosesByKey] = useState<DoseMap>({});
  const [lastSwapDiff, setLastSwapDiff] = useState<SwapDiff | null>(null);
  const lastCheckedSigRef = useRef<string>('');
  const lastTimetableSigRef = useRef<string>('');

  const brandByKey = useMemo(() => new Map(allBrands.map((b) => [b.key, b])), [allBrands]);

  const checkResult = useMemo<CheckCabinetResult>(() => {
    if (rawCheckResult.clashes.length === 0) return rawCheckResult;
    const clashes = applyDoseOverridesToClashes(rawCheckResult.clashes, brandByKey, dosesByKey);
    return { ...rawCheckResult, clashes };
  }, [rawCheckResult, brandByKey, dosesByKey]);

  const timetable = useMemo(
    () => applyDoseOverridesToTimetable(rawTimetable, dosesByKey),
    [rawTimetable, dosesByKey]
  );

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
    setRawCheckResult(result);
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
      setDosesByKey({});
      recordCheck(hash.check, lastCheckedSigRef.current);
      return;
    }
    const initPerson = boot.people.find((p) => p.name === boot.initialPerson);
    lastCheckedSigRef.current = brandSig(boot.initialPerson, boot.initialBrandKeys, []);
    lastTimetableSigRef.current = boot.initialTimetable
      ? `${boot.initialPerson}|${boot.initialBrandKeys.join(',')}`
      : '';
    setAllBrands(boot.initialBrands);
    setActivePerson(boot.initialPerson);
    setSelectedBrandKeys(boot.initialBrandKeys);
    setDosesByKey(dosesFromPerson(initPerson));
    recordCheck(boot.initialCheck, lastCheckedSigRef.current);
    setRawTimetable(boot.initialTimetable);
  }, [recordCheck]);

  const loadPerson = useCallback((person: PersonItem) => {
    setActivePerson(person.name);
    setSelectedBrandKeys(person.brands.map((b) => b.key));
    setSelectedFoodKeys([]);
    setDosesByKey(dosesFromPerson(person));
  }, []);

  const selectPerson = useCallback(
    (personName: string) => {
      setLastSwapDiff(null);
      setActivePerson(personName);
      if (personName === 'Custom') {
        setSelectedBrandKeys([]);
        setSelectedFoodKeys([]);
        setDosesByKey({});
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
      setSelectedBrandKeys((prev) => [
        ...prev,
        ...brands.map((b) => b.key).filter((k, i, a) => !prev.includes(k) && a.indexOf(k) === i),
      ]);
    },
    [markCustom]
  );

  const removeBrand = useCallback(
    (key: string) => {
      markCustom();
      setSelectedBrandKeys((prev) => prev.filter((k) => k !== key));
      setDosesByKey((prev) => {
        if (!(key in prev)) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [markCustom]
  );

  const setBrandDose = useCallback((brandKey: string, next: number | null) => {
    setDosesByKey((prev) => ({ ...prev, [brandKey]: next }));
  }, []);

  const toggleFood = useCallback((key: string) => {
    setLastSwapDiff(null);
    setSelectedFoodKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }, []);

  const clearCabinet = useCallback(() => {
    setActivePerson('Custom');
    setSelectedBrandKeys([]);
    setSelectedFoodKeys([]);
    setDosesByKey({});
  }, []);

  const loadDemoCabinet = useCallback((brandKey: string, foodKey: string) => {
    setActivePerson('Custom');
    setSelectedBrandKeys([brandKey]);
    setSelectedFoodKeys([foodKey]);
    setDosesByKey({});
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
    timetable, setTimetable: setRawTimetable, activePerson, setActivePerson,
    selectedBrandKeys, setSelectedBrandKeys, selectedFoodKeys, setSelectedFoodKeys,
    dosesByKey, setDosesByKey, setBrandDose,
    lastSwapDiff, setLastSwapDiff, lastCheckedSigRef, lastTimetableSigRef,
    brandByKey, clashingBrandKeys, majorCount, moderateCount, selectedBrandsList, selectedFoodsList,
    applyBoot, loadPerson, selectPerson, addBrand, addBrands, removeBrand, toggleFood, clearCabinet,
    loadDemoCabinet, undoSwap,
  };
}

export type CabinetState = ReturnType<typeof useCabinetState>;
