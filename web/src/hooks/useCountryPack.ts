// Country pack switching (India/US): swaps the engine pack and resets the cabinet.
import { useCallback, useState } from 'react';
import { brandSig } from '../checkStatus';
import { persistCountry } from '../country';
import type { CountryCode } from '../types';
import type { MedClashWorkerClient } from '../workerClient';
import { EMPTY_CHECK, type CabinetState } from './useCabinetState';

export function useCountryPack(db: MedClashWorkerClient | null, cabinet: CabinetState) {
  const [switchingCountry, setSwitchingCountry] = useState(false);
  const {
    country, people, setCountry, setFoods, setPeople, setAllBrands, setTimetable, recordCheck,
    setSelectedFoodKeys, setSelectedBrandKeys, setLastSwapDiff, setActivePerson, loadPerson,
    lastCheckedSigRef, lastTimetableSigRef,
  } = cabinet;

  const switchCountry = useCallback(
    async (next: CountryCode, personName?: string) => {
      if (!db) return;
      if (next === country && !personName) return;
      let nextPeople = people;
      if (next !== country) {
        setSwitchingCountry(true);
        try {
          const boot = await db.switchCountry(next);
          nextPeople = boot.people;
          setCountry(next);
          persistCountry(next);
          setFoods(boot.foods);
          setPeople(boot.people);
          setAllBrands(boot.initialBrands);
          lastTimetableSigRef.current = '';
          setTimetable(null);
          setSelectedFoodKeys([]);
          setLastSwapDiff(null);
          const customTarget = personName ? nextPeople.find((p) => p.name === personName) : undefined;
          if (customTarget && customTarget.name !== boot.initialPerson) {
            lastCheckedSigRef.current = '';
            recordCheck(EMPTY_CHECK, '');
            loadPerson(customTarget);
          } else {
            const sig = brandSig(boot.initialPerson, boot.initialBrandKeys, []);
            lastCheckedSigRef.current = sig;
            setActivePerson(boot.initialPerson);
            setSelectedBrandKeys(boot.initialBrandKeys);
            recordCheck(boot.initialCheck, sig);
          }
        } finally {
          setSwitchingCountry(false);
        }
        return;
      }
      const person = personName ? nextPeople.find((p) => p.name === personName) : undefined;
      if (person) loadPerson(person);
    },
    [db, country, people, setCountry, setFoods, setPeople, setAllBrands, setTimetable, recordCheck, setSelectedFoodKeys, setSelectedBrandKeys, setLastSwapDiff, setActivePerson, loadPerson, lastCheckedSigRef, lastTimetableSigRef]
  );

  return { switchCountry, switchingCountry };
}
