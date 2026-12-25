export interface PersistedTakesEdge {
  person: string;
  brandKey: string;
  dose: string;
  since: string;
}

export interface OpfsBridge {
  storageMode: 'opfs' | 'memory';
  fallbackReason?: string;
  persistedTakes: PersistedTakesEdge[];
  recordTakes(
    person: string,
    brandKey: string,
    dose?: string,
    since?: string,
    brandName?: string,
    country?: string
  ): Promise<void>;
  resetDemo(): Promise<void>;
}

/**
 * Connect to the dedicated Relate OPFS Web Worker (`opfs://medclash`),
 * falling back cleanly to in-memory mode (with a logged reason) if OPFS is unavailable.
 */
export async function connectOpfsWorker(): Promise<OpfsBridge> {
  if (typeof Worker === 'undefined' || typeof navigator === 'undefined') {
    return createMemoryBridge('Web Workers unavailable in this environment');
  }

  try {
    const worker = new Worker(new URL('./relateOpfs.worker.ts', import.meta.url), {
      type: 'module',
    });

    let seq = 1;
    const call = <T>(payload: Record<string, unknown>, timeoutMs = 25000): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const id = seq++;
        const cleanup = () => {
          window.clearTimeout(timer);
          worker.removeEventListener('message', onMsg);
          worker.removeEventListener('error', onErr);
        };
        const timer = window.setTimeout(() => {
          cleanup();
          reject(new Error(`OPFS worker timed out after ${timeoutMs} ms`));
        }, timeoutMs);

        const onMsg = (evt: MessageEvent) => {
          if (evt.data?.id !== id) return;
          cleanup();
          if (evt.data.ok) {
            resolve(evt.data as T);
          } else {
            reject(new Error(evt.data.error ?? 'OPFS worker error'));
          }
        };
        const onErr = (evt: ErrorEvent) => {
          cleanup();
          reject(new Error(evt.message || 'OPFS worker failed to load'));
        };
        worker.addEventListener('message', onMsg);
        worker.addEventListener('error', onErr);
        worker.postMessage({ id, ...payload });
      });

    const initRes = await call<{
      storageMode: 'opfs';
      takes: PersistedTakesEdge[];
    }>({ type: 'init' });

    return {
      storageMode: 'opfs',
      persistedTakes: initRes.takes ?? [],
      async recordTakes(
        person,
        brandKey,
        dose = 'as directed',
        since = '2026-12',
        brandName?: string,
        country?: string
      ) {
        await call({ type: 'recordTakes', person, brandKey, dose, since, brandName, country });
      },
      async resetDemo() {
        await call({ type: 'reset' });
      },
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.warn(`[MedClash OPFS] Falling back to in-memory storage: ${reason}`);
    return createMemoryBridge(reason);
  }
}

function createMemoryBridge(fallbackReason: string): OpfsBridge {
  return {
    storageMode: 'memory',
    fallbackReason,
    persistedTakes: [],
    async recordTakes() {
      // in-memory fallback
    },
    async resetDemo() {
      // in-memory fallback
    },
  };
}
