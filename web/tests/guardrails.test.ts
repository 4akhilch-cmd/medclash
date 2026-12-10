import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootNodeDb } from '../src/db';
it('graph type rejects a malformed Brand and classify flags DELETE as a write, without changing the graph', () => {
  const db = bootNodeDb(readFileSync(require.resolve('@relate/relate-wasm/relate_bg.wasm')), undefined, 'in');
  const before = db.getAllBrands().length;
  const p = db.proveGuardrails();
  expect(p.schemaRejected).toBe(true);
  expect(p.deleteType).toBe('w');
  expect(p.readType).toBe('r');
  expect(db.getAllBrands().length).toBe(before);
});
