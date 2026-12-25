// Boots the Relate WASM engine in a worker, restores a shared cabinet from the URL hash, and connects OPFS.
import { startTransition, useEffect, useState } from 'react';
import type { StorageMode } from '../appTypes';
import { INITIAL_BOOT_PROGRESS, type BootProgress } from '../bootPreview';
import type { FailedExtBrand } from '../brandsExt';
import { markFirstResultReady } from '../firstResult';
import type { OpfsBridge } from '../opfsSync';
import { extractRawCabinetBrandKeys, parseCabinetHash, type ParsedCabinetHash } from '../shareHash';
import type { BrandSummary, CountryCode, PersonItem } from '../types';
import {
  bootWorkerClient,
  subscribeBootProgress,
  type BootPayload,
  type CheckCabinetResult,
  type MedClashWorkerClient,
} from '../workerClient';

export interface BootEvent {
  boot: BootPayload;
  /** Present when the page was opened with a shared `#cabinet=` link. */
  hash: {
    brandsList: BrandSummary[];
    parsed: ParsedCabinetHash | null;
    check: CheckCabinetResult;
    failedBrands: FailedExtBrand[];
  } | null;
}

async function readSharedCabinet(
  client: MedClashWorkerClient,
  boot: BootPayload,
  cancelled: () => boolean
): Promise<BootEvent['hash'] | 'cancelled'> {
  const rawKeys = extractRawCabinetBrandKeys(window.location.hash);
  const extRes = rawKeys.length > 0 ? await client.ensureExtBrands(rawKeys) : { brands: [], failed: [] };
  if (cancelled()) return 'cancelled';
  const brandsList = await client.getAllBrands();
  if (cancelled()) return 'cancelled';
  const parsed = parseCabinetHash(
    window.location.hash,
    brandsList.map((b) => b.key),
    boot.foods.map((f) => f.key)
  );
  const check =
    parsed && parsed.brandKeys.length > 0
      ? await client.checkCabinet(parsed.brandKeys, parsed.foodKeys)
      : extRes.failed.length > 0
        ? { clashes: [], swaps: [], elapsedMs: 0 }
        : boot.initialCheck;
  return cancelled() ? 'cancelled' : { brandsList, parsed, check, failedBrands: extRes.failed };
}

async function replayPersistedTakes(
  client: MedClashWorkerClient,
  bridge: OpfsBridge
): Promise<FailedExtBrand[]> {
  const keys = bridge.persistedTakes.map((e) => e.brandKey);
  const extRes = keys.length > 0 ? await client.ensureExtBrands(keys) : { brands: [], failed: [] };
  for (const edge of bridge.persistedTakes) {
    try {
      await client.recordPersonTakes(edge.person, edge.brandKey, edge.dose, edge.since);
    } catch {
      // ignore unknown brand key
    }
  }
  return extRes.failed;
}

export function useEngineBoot(
  initialCountry: CountryCode,
  onBoot: (e: BootEvent) => void,
  onPeopleRefreshed: (people: PersonItem[]) => void,
  onPersistedFailed?: (failed: FailedExtBrand[]) => void
) {
  const [db, setDb] = useState<MedClashWorkerClient | null>(null);
  const [bootProgress, setBootProgress] = useState<BootProgress>(INITIAL_BOOT_PROGRESS);
  const [bootError, setBootError] = useState<string | null>(null);
  const [opfsBridge, setOpfsBridge] = useState<OpfsBridge | null>(null);
  const [storageMode, setStorageMode] = useState<StorageMode>('memory');
  const [startCountry] = useState(initialCountry);

  useEffect(() => {
    let cancelled = false;
    const isCancelled = () => cancelled;
    const unsub = subscribeBootProgress((progress) => {
      if (!cancelled) setBootProgress(progress);
    });

    const connectOpfs = async (client: MedClashWorkerClient) => {
      const { connectOpfsWorker } = await import('../opfsSync');
      const bridge = await connectOpfsWorker();
      if (cancelled) return;
      setOpfsBridge(bridge);
      setStorageMode(bridge.storageMode);
      if (bridge.storageMode === 'opfs' && bridge.persistedTakes.length > 0) {
        const failed = await replayPersistedTakes(client, bridge);
        const refreshed = await client.listPeople();
        if (!cancelled) {
          onPeopleRefreshed(refreshed);
          if (failed.length > 0) onPersistedFailed?.(failed);
        }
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
  }, [startCountry, onBoot, onPeopleRefreshed, onPersistedFailed]);

  return { db, bootStage: bootProgress.stage, bootProgress, bootError, opfsBridge, storageMode };
}
