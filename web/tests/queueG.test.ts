import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { askCaregiverInBrowser } from '../src/caregiverAsk';
import { bootNodeDb } from '../src/db';
import { formatPathText } from '../src/doctorSheet';
import { encodeCabinetHash, parseCabinetHash } from '../src/shareHash';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('Queue G: arrows, telemetry, caregiver ask, share hash, and Cypher export', () => {
  const wasmBytes = fs.readFileSync(wasmPath);

  it('produces incoming edge arrows, fixed inhibition grammar, and real Relate telemetry', () => {
    const db = bootNodeDb(wasmBytes);
    const foods = db.listFoods();
    const grapefruitKey =
      foods.find((f) => f.name.toLowerCase().includes('grapefruit'))?.key ?? 'grapefruit';

    const res = db.checkCabinet(['atorva10'], [grapefruitKey]);
    const enz = res.clashes.find((c) => c.type === 'enzyme_clash');
    expect(enz).toBeDefined();
    expect(enz!.detail).toContain('inhibition of');
    expect(enz!.detail).not.toContain('inhibits effect');
    expect(enz!.telemetry).toBeDefined();
    expect(enz!.telemetry!.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(enz!.telemetry!.operators.length).toBeGreaterThan(0);

    const pathTxt = formatPathText(enz!.path);
    expect(pathTxt).toContain('<-[INHIBITS]-');
  });

  it('answers caregiver questions and persists TAKES edges in Relate WASM transactions', () => {
    const db = bootNodeDb(wasmBytes);

    const q1 = askCaregiverInBrowser('Can Grandpa take Brufen for knee pain?', db);
    expect(q1.verdict).toBe('CLASH_FOUND');
    expect(q1.clashes.length).toBeGreaterThan(0);
    expect(q1.disclaimer).toContain('Information only, not medical advice');

    const qUnknown = askCaregiverInBrowser('Can Mom take Vitamin C?', db);
    expect(qUnknown.verdict).toBe('NOT_FOUND');
    expect(qUnknown.headline).toContain('is not in our data, so it was not checked');

    const qRem = askCaregiverInBrowser('Mom started Crocin Cold & Flu', db);
    expect(qRem.intent).toBe('remember');
    expect(qRem.recorded?.person).toBe('Mom');
    expect(qRem.verdict).toBe('CLASH_FOUND');

    const cypher = db.exportHouseholdCypher();
    expect(cypher).toContain('MERGE (:Person');
    expect(cypher).toContain('MERGE (p)-[t:TAKES]->(b)');
  });

  it('encodes and parses shareable cabinet URL hashes cleanly', () => {
    const hash = encodeCabinetHash(['dolo650', 'sinarest'], ['grapefruitjuice']);
    expect(hash).toBe('#cabinet=dolo650,sinarest&foods=grapefruitjuice');

    const parsed = parseCabinetHash(
      '#cabinet=dolo-650,sinarest&foods=grapefruit',
      ['dolo650', 'sinarest', 'pan40'],
      ['grapefruitjuice', 'alcohol']
    );
    expect(parsed).toEqual({
      brandKeys: ['dolo650', 'sinarest'],
      foodKeys: ['grapefruitjuice'],
    });
  });
});
