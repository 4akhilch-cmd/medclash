import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('Round 9: Read-Only Cypher Playground (Run / EXPLAIN / PROFILE)', () => {
  const wasmBytes = fs.readFileSync(wasmPath);
  const medDb = bootNodeDb(wasmBytes);

  it('preloads named MedClash queries and executes Run, EXPLAIN, and PROFILE in WASM', () => {
    const presets = medDb.getNamedQueryPresets();
    expect(presets.length).toBeGreaterThanOrEqual(5);
    const dup = presets.find((p) => p.id === 'duplicate_ingredient')!;
    expect(dup).toBeDefined();

    const runRes = medDb.runReadOnlyPlayground(dup.cypher, { brands: ['dolo650', 'sinarest'] }, 'run');
    expect(runRes.error).toBeUndefined();
    expect(runRes.rows.length).toBeGreaterThan(0);

    const explainRes = medDb.runReadOnlyPlayground(
      dup.cypher,
      { brands: ['dolo650', 'sinarest'] },
      'explain'
    );
    expect(explainRes.error).toBeUndefined();
    expect(explainRes.operators.length).toBeGreaterThan(0);

    const profileRes = medDb.runReadOnlyPlayground(
      dup.cypher,
      { brands: ['dolo650', 'sinarest'] },
      'profile'
    );
    expect(profileRes.error).toBeUndefined();
    expect(profileRes.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it('blocks all Cypher and GQL write statements via Relate classify() + readOnly mode', () => {
    const beforeCount = Number(
      medDb.run('MATCH (n) RETURN count(n) AS c').rows[0]?.c ?? 0
    );

    const writeQueries = [
      "INSERT (:Evil {name: 'pwned'})",
      "/* comment */ INSERT (:Evil {name: 'pwned'})",
      "PROFILE INSERT (:Evil {name: 'pwned'})",
      "CREATE (:Person {name: 'Hacker'})",
      "MERGE (:Person {name: 'Hacker'})",
      'MATCH (n:Person) SET n.hacked = true RETURN n',
      'MATCH (n:Person) REMOVE n.age RETURN n',
      'MATCH (n) DELETE n',
      'MATCH (n) DETACH DELETE n',
    ];

    for (const q of writeQueries) {
      for (const mode of ['run', 'explain', 'profile'] as const) {
        const res = medDb.runReadOnlyPlayground(q, {}, mode);
        expect(res.error, `Expected write query to be rejected: ${q} (${mode})`).toContain(
          'Read-only playground'
        );
      }
    }

    const afterCount = Number(
      medDb.run('MATCH (n) RETURN count(n) AS c').rows[0]?.c ?? 0
    );
    expect(afterCount).toBe(beforeCount);
    const evilCount = Number(
      medDb.run('MATCH (n:Evil) RETURN count(n) AS c').rows[0]?.c ?? 0
    );
    expect(evilCount).toBe(0);
  });
});
