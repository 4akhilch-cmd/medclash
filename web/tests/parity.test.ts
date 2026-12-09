import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { trigramVector } from '../src/trigram';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

interface ParityCase {
  name?: string;
  brands: string[];
  foods?: string[];
  expected_clash_keys?: string[];
  expected_types?: string[];
  min_clashes?: number;
}

const FALLBACK_PARITY_CASES: ParityCase[] = [
  { name: 'Mom fever+cold duplicate paracetamol', brands: ['dolo650', 'sinarest'], expected_types: ['duplicate_ingredient'] },
  { name: 'Crocin Cold & Flu + Dolo 650', brands: ['dolo650', 'crocincoldandflu'], expected_types: ['duplicate_ingredient'] },
  { name: 'Grandpa full cabinet (>=3 clashes)', brands: ['ecosprin75', 'telma40', 'glycomet500', 'brufen400', 'lasix40'], min_clashes: 3 },
  { name: 'Aspirin + Ibuprofen direct + same_class', brands: ['ecosprin75', 'brufen400'], expected_types: ['direct_interaction', 'same_class'] },
  { name: 'Atorva 10 + Grapefruit CYP3A4', brands: ['atorva10'], foods: ['grapefruitjuice'], expected_types: ['enzyme_clash'] },
  { name: 'Atorva 10 + St Johns wort CYP3A4 inducer', brands: ['atorva10'], foods: ['stjohnswort'], expected_types: ['enzyme_clash'] },
  { name: 'Dad Clopilet + Omez CYP2C19 + direct', brands: ['clopilet75', 'omez20'], expected_types: ['direct_interaction', 'enzyme_clash'] },
  { name: 'Atorva 10 + Claribid CYP3A4', brands: ['atorva10', 'claribid500'], expected_types: ['direct_interaction', 'enzyme_clash'] },
  { name: 'Warf 5 + Ecosprin 75 bleeding', brands: ['warf5', 'ecosprin75'], expected_types: ['direct_interaction'] },
  { name: 'Clean cabinet: Pan 40 + Glycomet 500', brands: ['pan40', 'glycomet500'], min_clashes: 0, expected_types: [] },
];

describe('MedClash WASM parity & trigram checks', () => {
  const wasmBytes = fs.readFileSync(wasmPath);
  const realCypherPath = path.join(repoRoot, 'data', 'export', 'medclash.cypher');
  const parityCasesPath = path.join(repoRoot, 'tests', 'parity_cases.json');
  const trigramExamplesPath = path.join(repoRoot, 'queries', 'trigram_examples.json');

  const cypherText = fs.existsSync(realCypherPath)
    ? fs.readFileSync(realCypherPath, 'utf-8')
    : undefined;
  const medDb = bootNodeDb(wasmBytes, cypherText);

  it('matches trigram_examples.json when present (or self-consistent 64-dim L2 unit vectors)', () => {
    if (fs.existsSync(trigramExamplesPath)) {
      const examples = JSON.parse(fs.readFileSync(trigramExamplesPath, 'utf-8')) as Array<{
        text?: string;
        name?: string;
        vec: number[];
      }>;
      expect(examples.length).toBeGreaterThan(0);
      for (const ex of examples) {
        const input = ex.text ?? ex.name ?? '';
        const actual = trigramVector(input);
        expect(actual).toHaveLength(ex.vec.length);
        for (let i = 0; i < actual.length; i++) {
          expect(actual[i]).toBeCloseTo(ex.vec[i], 3);
        }
      }
    } else {
      for (const sample of ['Dolo 650', 'Sinarest', 'Crocin Cold & Flu', 'Ecosprin 75', 'Atorva 10']) {
        const v = trigramVector(sample);
        expect(v).toHaveLength(64);
        const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
        expect(norm).toBeCloseTo(1, 3);
      }
    }
  });

  it('matches parity_cases.json (or 10-cabinet fixture parity suite)', () => {
    if (fs.existsSync(parityCasesPath) && fs.existsSync(realCypherPath)) {
      const cases = JSON.parse(fs.readFileSync(parityCasesPath, 'utf-8')) as ParityCase[];
      expect(cases.length).toBeGreaterThan(0);
      for (const c of cases) {
        const { clashes } = medDb.checkCabinet(c.brands, c.foods ?? []);
        if (Array.isArray(c.expected_clash_keys)) {
          const gotKeys = clashes.map((x) => x.clashKey).sort();
          const expKeys = [...c.expected_clash_keys].sort();
          expect(gotKeys, `Parity mismatch for ${c.name ?? c.brands.join(',')}`).toEqual(expKeys);
        } else if (Array.isArray(c.expected_types)) {
          const gotTypes = new Set(clashes.map((x) => x.type));
          for (const t of c.expected_types) {
            expect(gotTypes.has(t as never)).toBe(true);
          }
        }
      }
    } else {
      for (const c of FALLBACK_PARITY_CASES) {
        const { clashes } = medDb.checkCabinet(c.brands, c.foods ?? []);
        if (typeof c.min_clashes === 'number') {
          if (c.min_clashes === 0 && c.expected_types?.length === 0) {
            expect(clashes, c.name).toHaveLength(0);
          } else {
            expect(clashes.length, c.name).toBeGreaterThanOrEqual(c.min_clashes);
          }
        }
        if (c.expected_types && c.expected_types.length > 0) {
          const gotTypes = new Set(clashes.map((x) => x.type));
          for (const t of c.expected_types) {
            expect(gotTypes.has(t as never), `${c.name} missing ${t}`).toBe(true);
          }
        }
      }
    }
  });
});
