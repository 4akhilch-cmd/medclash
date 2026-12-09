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

  it('blocks write Cypher statements in the read-only playground', () => {
    const createRes = medDb.runReadOnlyPlayground("CREATE (:Person {name: 'Hacker'})", {}, 'run');
    expect(createRes.error).toContain('Read-only playground');

    const delRes = medDb.runReadOnlyPlayground('MATCH (n) DETACH DELETE n', {}, 'run');
    expect(delRes.error).toContain('Read-only playground');
  });
});
