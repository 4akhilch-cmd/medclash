// Household actions: share link, Cypher download, caregiver Q&A, OPFS reset and person refresh.
import { useCallback, useState } from 'react';
import type { OpfsBridge } from '../opfsSync';
import { encodeCabinetHash } from '../shareHash';
import type { MedClashWorkerClient } from '../workerClient';
import type { CabinetState } from './useCabinetState';

function downloadTextFile(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function useHouseholdActions(
  db: MedClashWorkerClient | null,
  opfsBridge: OpfsBridge | null,
  cabinet: CabinetState
) {
  const { country, selectedBrandKeys, selectedFoodKeys, setPeople, loadPerson } = cabinet;
  const [linkCopied, setLinkCopied] = useState(false);

  const shareLink = useCallback(async () => {
    const hash = encodeCabinetHash(selectedBrandKeys, selectedFoodKeys, country);
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    try {
      window.history.replaceState(null, '', hash || window.location.pathname);
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard errors
    }
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2200);
  }, [selectedBrandKeys, selectedFoodKeys, country]);

  const downloadCypher = useCallback(() => {
    if (!db) return;
    void db.exportHouseholdCypher().then((cypher) => downloadTextFile('medclash-household.cypher', cypher));
  }, [db]);

  const householdMutated = useCallback(
    (personName?: string) => {
      if (!db) return;
      void db.listPeople().then((refreshed) => {
        setPeople(refreshed);
        const p = personName
          ? refreshed.find((x) => x.name.toLowerCase() === personName.toLowerCase())
          : undefined;
        if (p) loadPerson(p);
      });
    },
    [db, setPeople, loadPerson]
  );

  const resetDemo = useCallback(async () => {
    if (opfsBridge) await opfsBridge.resetDemo();
    window.location.hash = '';
    window.location.reload();
  }, [opfsBridge]);

  const askCaregiver = useCallback(
    async (question: string) => {
      if (!db) throw new Error('Relate WASM is still loading');
      const answer = await db.askCaregiver(question);
      if (answer.intent === 'remember' && answer.recorded && opfsBridge) {
        void opfsBridge.recordTakes(
          answer.recorded.person,
          answer.recorded.brandKey,
          undefined,
          undefined,
          answer.recorded.brand,
          country
        );
      }
      return answer;
    },
    [db, opfsBridge, country]
  );

  return { linkCopied, shareLink, downloadCypher, householdMutated, resetDemo, askCaregiver };
}
