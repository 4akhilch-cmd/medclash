/// <reference lib="webworker" />
/**
 * Dedicated Web Worker hosting Relate WASM with OPFS persistence (`opfs://medclash`).
 *
 * Per Relate v1.6.0 ADR-0145, `RelateDb.open("opfs://...")` must run inside a
 * dedicated Web Worker. This worker persists household `(:Person)-[:TAKES]->(:Brand)`
 * mutations across reloads and falls back cleanly if OPFS is unavailable.
 */

import init, { RelateDb } from '@relate/relate-wasm';
import wasmUrl from '@relate/relate-wasm/relate_bg.wasm?url';
import { GRAPH_CYPHER } from 'virtual:medclash-assets';

const OPFS_URI = 'opfs://medclash';
const RELATE_WASM_OPTIONS = {
  maxTraversalDepth: 6,
  logicalGraphSizeLimit: 64 * 1024 * 1024,
};

type WorkerRequest =
  | { id: number; type: 'init' }
  | {
      id: number;
      type: 'recordTakes';
      person: string;
      brandKey: string;
      dose: string;
      since: string;
      brandName?: string;
      country?: string;
    }
  | { id: number; type: 'reset' };

interface TakesEdge {
  person: string;
  brandKey: string;
  dose: string;
  since: string;
}

let opfsDb: RelateDb | null = null;
let wasmReady = false;

async function ensureWasm(): Promise<void> {
  if (wasmReady) return;
  await init({ module_or_path: wasmUrl });
  wasmReady = true;
}

function queryTakesEdges(db: RelateDb): TakesEdge[] {
  const raw = db.execute(
    `MATCH (p:Person)-[t:TAKES]->(b:Brand)
     RETURN p.name AS person, b.key AS brandKey, t.dose AS dose, t.since AS since`,
    null
  );
  const env = JSON.parse(raw) as { rows?: Record<string, unknown>[] };
  return (env.rows ?? [])
    .filter((r) => r.person && r.brandKey)
    .map((r) => ({
      person: String(r.person),
      brandKey: String(r.brandKey),
      dose: String(r.dose ?? 'as directed'),
      since: String(r.since ?? '2026-12'),
    }));
}

function countNodes(db: RelateDb): number {
  const raw = db.execute('MATCH (n) RETURN count(n) AS c', null);
  const env = JSON.parse(raw) as { rows?: Record<string, unknown>[] };
  const val = env.rows?.[0]?.c;
  return typeof val === 'number' ? val : 0;
}

self.onmessage = async (evt: MessageEvent<WorkerRequest>) => {
  const msg = evt.data;
  try {
    await ensureWasm();

    if (msg.type === 'init') {
      opfsDb = await RelateDb.open(OPFS_URI, false, null, RELATE_WASM_OPTIONS);
      const existingCount = countNodes(opfsDb);
      let seeded = false;
      if (existingCount === 0) {
        opfsDb.executeScript(GRAPH_CYPHER, null);
        seeded = true;
      }
      const takes = queryTakesEdges(opfsDb);
      self.postMessage({
        id: msg.id,
        ok: true,
        storageMode: 'opfs',
        seeded,
        takes,
      });
      return;
    }

    if (msg.type === 'recordTakes') {
      if (!opfsDb) throw new Error('OPFS database not initialized');
      opfsDb.begin();
      try {
        opfsDb.execute(
          `MERGE (b:Brand {key: $brandKey})
           ON CREATE SET b.name = $brandName, b.country = $country
           MERGE (p:Person {name: $person})
           MERGE (p)-[t:TAKES]->(b)
           SET t.dose = $dose, t.since = $since
           RETURN p.name AS person, b.key AS brandKey`,
          JSON.stringify({
            person: msg.person,
            brandKey: msg.brandKey,
            brandName: msg.brandName ?? msg.brandKey,
            country: msg.country ?? 'in',
            dose: msg.dose,
            since: msg.since,
          })
        );
        opfsDb.commit();
      } catch (e) {
        try {
          opfsDb.rollback();
        } catch {
          // ignore
        }
        throw e;
      }
      self.postMessage({ id: msg.id, ok: true });
      return;
    }

    if (msg.type === 'reset') {
      if (opfsDb) {
        opfsDb.execute('MATCH (n) DETACH DELETE n', null);
        opfsDb.executeScript(GRAPH_CYPHER, null);
      }
      self.postMessage({ id: msg.id, ok: true });
      return;
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
