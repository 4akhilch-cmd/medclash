import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bootNodeDb } from '../src/db';
import { buildWhatsAppSummary } from '../src/doctorSheet';
import { STRINGS } from '../src/i18n';
import { solveTimetableFromRows } from '../src/timetable';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const wasmPath = path.resolve(__dirname, '../node_modules/@relate/relate-wasm/relate_bg.wasm');

describe('Round 8: Dose Spacing, Indian Diet Foods, & Graph-Generated Daily Schedule', () => {
  const wasmBytes = fs.readFileSync(wasmPath);
  const medDb = bootNodeDb(wasmBytes);

  it('exposes Indian diet Food nodes (dairy, leafygreens, caffeine) and flags food_interaction + spacing', () => {
    const foods = medDb.listFoods();
    const keys = foods.map((f) => f.key);
    expect(keys).toContain('dairy');
    expect(keys).toContain('leafygreens');
    expect(keys).toContain('caffeine');

    const warfPalak = medDb.checkCabinet(['warf5'], ['leafygreens']);
    expect(warfPalak.clashes.some((c) => c.type === 'food_interaction')).toBe(true);

    const thyroOmez = medDb.checkCabinet(['thyronorm50', 'omez20'], ['dairy']);
    const spacingClash = thyroOmez.clashes.find((c) => c.spacingHours && c.spacingHours >= 4);
    expect(spacingClash).toBeDefined();
    expect(spacingClash?.spacingAdvice).toContain('4 h');
  });

  it('generates a feasible 5-slot daily timetable from queries/timetable.cypher with graph paths', () => {
    const grandpaTT = medDb.buildDailyTimetable('Grandpa', []);
    expect(grandpaTT.feasible).toBe(true);
    expect(grandpaTT.empty).toBe(false);
    const totalPlaced = Object.values(grandpaTT.slots).reduce((s, arr) => s + arr.length, 0);
    expect(totalPlaced).toBeGreaterThanOrEqual(5);

    const multiSpacing = medDb.buildDailyTimetable('', ['thyronorm50', 'omez20', 'ciplox500']);
    expect(multiSpacing.feasible).toBe(true);
    const allPlacements = Object.values(multiSpacing.slots).flat();
    expect(allPlacements.length).toBe(3);
    const thyro = allPlacements.find((p) => p.brandKey === 'thyronorm50');
    expect(thyro?.rules.some((r) => r.path.includes('SPACE_APART'))).toBe(true);

    // Doctor Visit Sheet WhatsApp text includes Daily Schedule
    const waText = buildWhatsAppSummary({
      personName: 'Grandpa',
      dateStr: '09 Dec 2026',
      brands: medDb.getBrandsByKeys(['thyronorm50', 'omez20']),
      foods: [{ key: 'dairy', name: 'Milk curd & dairy (calcium)' }],
      clashes: medDb.checkCabinet(['thyronorm50', 'omez20'], ['dairy']).clashes,
      swaps: [],
      timetable: multiSpacing,
      lang: 'en',
    });
    expect(waText).toContain(STRINGS.en.sheetScheduleHeading);
    expect(waText).toContain(STRINGS.en.sheetTimingNotesHeading);
    expect(waText).toContain('Thyronorm 50');
  });

  it('reports feasible=false honestly when spacing constraints cannot be satisfied', () => {
    const impossible = solveTimetableFromRows(
      [
        {
          brand_key: 'drug_a',
          brand_name: 'Drug A',
          ingredients: ['IngA'],
          ingredient_keys: ['inga'],
          drug_classes: [],
          drug_spacing: [
            {
              other_type: 'Brand',
              other_key: 'drug_b',
              other_name: 'Drug B',
              ingredient: 'IngA',
              other_ingredient: 'IngB',
              hours: 20,
              reason: 'Requires 20 h gap',
              source: 'Test',
            },
          ],
          food_spacing: [],
        },
        {
          brand_key: 'drug_b',
          brand_name: 'Drug B',
          ingredients: ['IngB'],
          ingredient_keys: ['ingb'],
          drug_classes: [],
          drug_spacing: [],
          food_spacing: [],
        },
      ],
      null,
      'MATCH ...',
      'queries/timetable.cypher',
      1
    );
    expect(impossible.feasible).toBe(false);
    expect(impossible.conflicts.length).toBeGreaterThan(0);
    expect(impossible.conflicts[0]!.path).toContain('SPACE_APART');
  });
});
