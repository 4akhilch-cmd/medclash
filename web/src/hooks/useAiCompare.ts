// State for the benchmark comparison panel and the action that re-runs one of its cases live.
import { useCallback, useState } from 'react';
import type { ResultsTab } from '../appTypes';
import type { LlmCase } from '../llmBaseline';
import type { CountryCode } from '../types';
import type { CabinetState } from './useCabinetState';

export function useAiCompare(
  cabinet: CabinetState,
  switchCountry: (c: CountryCode) => Promise<void>,
  setActiveTab: (tab: ResultsTab) => void
) {
  const [open, setOpen] = useState(false);
  const { country, setActivePerson, setSelectedBrandKeys, setSelectedFoodKeys, setDosesByKey } = cabinet;
  const tryCase = useCallback(
    async (c: LlmCase) => {
      if (c.country !== country) await switchCountry(c.country);
      setActivePerson('Custom');
      setSelectedBrandKeys(c.brand_keys);
      setSelectedFoodKeys(c.food_keys);
      setDosesByKey({});
      setActiveTab('checker');
      document.getElementById('main-content')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [country, switchCountry, setActivePerson, setSelectedBrandKeys, setSelectedFoodKeys, setDosesByKey, setActiveTab]
  );
  return { open, setOpen, tryCase };
}
