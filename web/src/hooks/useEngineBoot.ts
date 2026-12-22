// Boots the Relate WASM engine in a worker, restores a shared cabinet from the URL hash, and connects OPFS.
import { startTransition, useEffect, useState } from 'react';
import type { StorageMode } from '../appTypes';
import type { BootStage } from '../bootPreview';
import { markFirstResultReady } from '../firstResult';
import type { OpfsBridge } from '../opfsSync';
import { parseCabinetHash, type ParsedCabinetHash } from '../shareHash';
import type { BrandSummary, CountryCode, PersonItem } from '../types';
import {
  bootWorkerClient,
  subscribeBootStage,
  type BootPayload,
  type CheckCabinetResult,
  type MedClashWorkerClient,
} from '../workerClient';

export interface BootEvent {
  boot: BootPayload;
  /** Present when the page was opened with a shared `#cabinet=` link. */
  hash: { brandsList: BrandSummary[]; parsed: ParsedCabinetHash | null; check: CheckCabinetResult } | null;
}

async function readSharedCabinet(
  client: MedClashWorkerClient,
  boot: BootPayload,
  cancelled: () => boolean
): Promise<BootEvent['hash'] | 'cancelled'> {
  const brandsList = await client.getAllBrands();
  if (cancelled()) return 'cancelled';
  const parsed = parseCabinetHash(
    window.location.hash,
    brandsList.map((b) => b.key),
    boot.foods.map((f) => f.key)
  );
  const check = parsed ? await client.checkCabinet(parsed.brandKeys, parsed.foodKeys) : boot.initialCheck;
  return cancelled() ? 'cancelled' : { brandsList, parsed, check };
}

async function replayPersistedTakes(client: MedClashWorkerClient, bridge: OpfsBridge): Promise<void> {
  for (const edge of bridge.persistedTakes) {
    try {
      await client.recordPersonTakes(edge.person, edge.brandKey, edge.dose, edge.since);
    } catch {
      // ignore unknown brand key
    }
  }
}

export function useEngineBoot(
  initialCountry: CountryCode,
  onBoot: (e: BootEvent) => void,
  onPeopleRefreshed: (people: PersonItem[]) => void
) {
  const [db, setDb] = useState<MedClashWorkerClient | null>(null);
  const [bootStage, setBootStage] = useState<BootStage>('wasm');
  const [bootError, setBootError] = useState<string | null>(null);
  const [opfsBridge, setOpfsBridge] = useState<OpfsBridge | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('memory');
  const [startCountry] = useState(initialCountry);

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;
    const unsub = subscribeBootStage((stage) => {
      if (!cancelled) setBootStage(stage);
    });

    const connectOpfs = async (client: MedClashWorkerClient) => {
      const { connectOpfsWorker } = await import('../opfsSync');
      const bridge = await connectOpfsWorker();
      if (cancelled) return;
      setOpfsBridge(bridge);
      setStorageMode(bridge.storageMode);
      if (bridge.storageMode === 'opfs' && bridge.persistedTakes.length > 0) {
        await replayPersistedTakes(client, bridge);
        const refreshed = await client.listPeople();
        if (!cancelled) onPeopleRefreshed(refreshed);
      }
    };

    const startBoot = async () => {
      const { client, boot } = await bootWorkerClient(startCountry);
      if (cancelled) return;
      const hasHash = window.location.hash.includes('cabinet=');
      const hash = hasHash ? await readSharedCabinet(client, boot, isCancelled) : null;
      if (hash === 'cancelled') return;
      startTransition(() => {
        setDb(client);
        onBoot({ boot, hash });
      });
      window.requestAnimationFrame(() => window.requestAnimationFrame(markFirstResultReady));
      // Connect the OPFS persistence worker after the first render settles.
      window.setTimeout(() => {
        if (!cancelled) void connectOpfs(client);
      }, 1500);
    };

    startBoot().catch((err) => {
      if (!cancelled) setBootError(err instanceof Error ? err.message : String(err));
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [startCountry, onBoot, onPeopleRefreshed]);

  return { db, bootStage, bootError, opfsBridge, storageMode };
}
