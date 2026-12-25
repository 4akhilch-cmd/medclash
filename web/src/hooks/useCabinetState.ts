// Cabinet state: household, selected brands/foods, session doses, check result, timetable, and edit handlers.
import { useCallback, useMemo, useRef, useState } from 'react';
import type { SwapDiff } from '../appTypes';
import type { FailedExtBrand } from '../brandsExt';
import { brandSig, checkStatus } from '../checkStatus';
import { detectDefaultCountry } from '../country';
import {
  applyDoseOverridesToClashes,
  applyDoseOverridesToTimetable,
  type DoseMap,
} from '../doseOverrides';
import { applyDoseOverridesToNutrients } from '../nutrientTotals';
import { allFoodKeys, nameMealsInClashes } from '../meals';
import type { BrandSummary, CountryCode, FoodItem, MealItem, PersonItem, TimetableResult } from '../types';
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
  const [tickedFoodKeys, setTickedFoodKeys] = useState<string[]>([]);
  const [meals, setMeals] = useState<MealItem[]>([]);
  const [selectedMeals, setSelectedMeals] = useState<MealItem[]>([]);
  const selectedFoodKeys = useMemo(() => allFoodKeys(tickedFoodKeys, selectedMeals), [tickedFoodKeys, selectedMeals]);
  const selectedMealKeys = useMemo(() => selectedMeals.map((m) => m.key), [selectedMeals]);
  /** Replaces the foods of the cabinet; meals belong to the cabinet that was replaced. */
  const setSelectedFoodKeys = useCallback((keys: string[]) => {
    setTickedFoodKeys(keys);
    setSelectedMeals([]);
  }, []);
  const [dosesByKey, setDosesByKey] = useState<DoseMap>({});
  const [lastSwapDiff, setLastSwapDiff] = useState<SwapDiff | null>(null);
  const [failedBrands, setFailedBrands] = useState<FailedExtBrand[]>([]);
  const lastCheckedSigRef = useRef<string>('');
  const lastTimetableSigRef = useRef<string>('');

  const brandByKey = useMemo(() => new Map(allBrands.map((b) => [b.key, b])), [allBrands]);

  const checkResult = useMemo<CheckCabinetResult>(() => {
    const dosed =
      rawCheckResult.clashes.length > 0
        ? applyDoseOverridesToClashes(rawCheckResult.clashes, brandByKey, dosesByKey)
        : rawCheckResult.clashes;
    const clashes = nameMealsInClashes(dosed, selectedMeals, foods);
    const nutrients = applyDoseOverridesToNutrients(rawCheckResult.nutrients, dosesByKey);
    if (clashes === rawCheckResult.clashes && nutrients === rawCheckResult.nutrients) return rawCheckResult;
    return { ...rawCheckResult, clashes, nutrients };
  }, [rawCheckResult, brandByKey, dosesByKey, selectedMeals, foods]);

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
    setMeals(boot.meals);
    setPeople(boot.people);
    if (hash) {
      setAllBrands(hash.brandsList);
      setFailedBrands(hash.failedBrands);
      if (!hash.parsed && hash.failedBrands.length === 0) return;
      const bKeys = hash.parsed?.brandKeys ?? [];
      const fKeys = hash.parsed?.foodKeys ?? [];
      lastCheckedSigRef.current = brandSig('Custom', bKeys, fKeys);
      setActivePerson('Custom');
      setSelectedBrandKeys(bKeys);
      setSelectedFoodKeys(fKeys);
      setDosesByKey({});
      recordCheck(hash.check, lastCheckedSigRef.current);
      return;
    }
    setFailedBrands([]);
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
  }, [recordCheck, setSelectedFoodKeys]);

  const loadPerson = useCallback((person: PersonItem) => {
    setActivePerson(person.name);
    setSelectedBrandKeys(person.brands.map((b) => b.key));
    setSelectedFoodKeys([]);
    setDosesByKey(dosesFromPerson(person));
  }, [setSelectedFoodKeys]);

  const selectPerson = useCallback(
    (personName: string) => {
      setLastSwapDiff(null);
      setFailedBrands([]);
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
    [people, loadPerson, setSelectedFoodKeys]
  );

  const markCustom = useCallback(() => {
    setLastSwapDiff(null);
    setActivePerson('Custom');
  }, []);

  const mergeCachedBrands = useCallback((brands: readonly BrandSummary[]) => {
    if (brands.length === 0) return;
    setAllBrands((prev) => {
      const byKey = new Map(prev.map((b) => [b.key, b]));
      for (const b of brands) byKey.set(b.key, b);
      return [...byKey.values()];
    });
  }, []);

  const addBrand = useCallback(
    (brand: BrandSummary) => {
      markCustom();
      mergeCachedBrands([brand]);
      setSelectedBrandKeys((prev) => (prev.includes(brand.key) ? prev : [...prev, brand.key]));
    },
    [markCustom, mergeCachedBrands]
  );

  const addBrands = useCallback(
    (brands: BrandSummary[]) => {
      if (brands.length === 0) return;
      markCustom();
      mergeCachedBrands(brands);
      setSelectedBrandKeys((prev) => [
        ...prev,
        ...brands.map((b) => b.key).filter((k, i, a) => !prev.includes(k) && a.indexOf(k) === i),
      ]);
    },
    [markCustom, mergeCachedBrands]
  );

  /** Medicines read from a note. A sample family member's cabinet is replaced, the person's own list is added to. */
  const addFromNote = useCallback(
    (brands: BrandSummary[], doses: DoseMap) => {
      const sample = activePerson !== 'Custom';
      setLastSwapDiff(null);
      setActivePerson('Custom');
      mergeCachedBrands(brands);
      setSelectedBrandKeys((prev) => [...new Set([...(sample ? [] : prev), ...brands.map((b) => b.key)])]);
      setDosesByKey((prev) => ({ ...(sample ? {} : prev), ...doses }));
      if (sample) {
        setTickedFoodKeys([]);
        setSelectedMeals([]);
      }
    },
    [activePerson, mergeCachedBrands]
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
    const on = selectedFoodKeys.includes(key);
    setTickedFoodKeys((prev) => (on ? prev.filter((k) => k !== key) : [...prev, key]));
    // A food that came with a meal can only go away with that meal.
    if (on) setSelectedMeals((prev) => prev.filter((m) => !m.foodKeys.includes(key)));
  }, [selectedFoodKeys]);

  const toggleMeal = useCallback((meal: MealItem) => {
    setLastSwapDiff(null);
    setSelectedMeals((prev) => (prev.some((m) => m.key === meal.key) ? prev.filter((m) => m.key !== meal.key) : [...prev, meal]));
  }, []);

  const clearCabinet = useCallback(() => {
    setActivePerson('Custom');
    setSelectedBrandKeys([]);
    setSelectedFoodKeys([]);
    setDosesByKey({});
    setFailedBrands([]);
  }, [setSelectedFoodKeys]);

  const loadDemoCabinet = useCallback((brandKey: string, foodKey: string) => {
    setActivePerson('Custom');
    setSelectedBrandKeys([brandKey]);
    setSelectedFoodKeys([foodKey]);
    setDosesByKey({});
    setFailedBrands([]);
  }, [setSelectedFoodKeys]);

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
    allBrands, setAllBrands, foods, setFoods, meals, setMeals, selectedMeals, selectedMealKeys, toggleMeal, people, setPeople, country, setCountry,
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
    failedBrands, setFailedBrands,
    lastSwapDiff, setLastSwapDiff, lastCheckedSigRef, lastTimetableSigRef,
    brandByKey, clashingBrandKeys, majorCount, moderateCount, selectedBrandsList, selectedFoodsList,
    applyBoot, loadPerson, selectPerson, addBrand, addBrands, addFromNote, removeBrand, toggleFood, clearCabinet,
    loadDemoCabinet, undoSwap,
  };
}

export type CabinetState = ReturnType<typeof useCabinetState>;
