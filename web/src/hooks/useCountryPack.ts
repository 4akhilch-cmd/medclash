// Country pack switching (India/US): clears the shelf immediately, swaps the engine pack, and loads the new cabinet.
import { useCallback, useState } from 'react';
import { brandSig } from '../checkStatus';
import { persistCountry } from '../country';
import type { CountryCode } from '../types';
import type { BootPayload, MedClashWorkerClient } from '../workerClient';
import { EMPTY_CHECK, type CabinetState } from './useCabinetState';

export function clearStaleCabinetHash(win: Pick<Window, 'location' | 'history'> | undefined = typeof window !== 'undefined' ? window : undefined): void {
  if (!win) return;
  if (/(?:cabinet|country|person|focus)=/.test(win.location.hash)) {
    win.history.replaceState(null, '', `${win.location.pathname}${win.location.search}`);
  }
}

function clearShelfForSwitch(cabinet: CabinetState) {
  clearStaleCabinetHash();
  cabinet.setSelectedBrandKeys([]);
  cabinet.setSelectedFoodKeys([]);
  cabinet.setDosesByKey({});
  cabinet.setLastSwapDiff(null);
  cabinet.setFailedBrands([]);
  cabinet.lastCheckedSigRef.current = '';
  cabinet.lastTimetableSigRef.current = '';
  cabinet.recordCheck(EMPTY_CHECK, '');
  cabinet.setTimetable(null);
}

function applyCountryBoot(cabinet: CabinetState, next: CountryCode, boot: BootPayload, personName?: string) {
  cabinet.setCountry(next);
  persistCountry(next);
  cabinet.setFoods(boot.foods);
  cabinet.setMeals(boot.meals);
  cabinet.setPeople(boot.people);
  cabinet.setAllBrands(boot.initialBrands);
  const customTarget = personName ? boot.people.find((p) => p.name === personName) : undefined;
  if (customTarget && customTarget.name !== boot.initialPerson) {
    cabinet.lastCheckedSigRef.current = '';
    cabinet.recordCheck(EMPTY_CHECK, '');
    cabinet.loadPerson(customTarget);
    return;
  }
  const sig = brandSig(boot.initialPerson, boot.initialBrandKeys, []);
  cabinet.lastCheckedSigRef.current = sig;
  const initial = boot.people.find((p) => p.name === boot.initialPerson);
  if (initial) cabinet.loadPerson(initial);
  cabinet.setSelectedBrandKeys(boot.initialBrandKeys);
  cabinet.recordCheck(boot.initialCheck, sig);
}

export function useCountryPack(db: MedClashWorkerClient | null, cabinet: CabinetState) {
  const [switchingCountry, setSwitchingCountry] = useState(false);

  const switchCountry = useCallback(
    async (next: CountryCode, personName?: string) => {
      if (!db) return;
      if (next === cabinet.country && !personName) return;
      if (next !== cabinet.country) {
        clearShelfForSwitch(cabinet);
        setSwitchingCountry(true);
        try {
          const boot = await db.switchCountry(next);
          applyCountryBoot(cabinet, next, boot, personName);
        } finally {
          setSwitchingCountry(false);
        }
        return;
      }
      const person = personName ? cabinet.people.find((p) => p.name === personName) : undefined;
      if (person) cabinet.loadPerson(person);
    },
    [db, cabinet]
  );

  return { switchCountry, switchingCountry };
}
