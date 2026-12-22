import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { askCaregiverInBrowser } from '../src/caregiverAsk';
import { bootNodeDb } from '../src/db';
import { buildWhatsAppSummary } from '../src/doctorSheet';

const wasm = fs.readFileSync(new URL('../node_modules/@relate/relate-wasm/relate_bg.wasm', import.meta.url));

describe('three medicine types together: kidney warning', () => {
  const db = bootNodeDb(wasm, undefined, 'in');
  const triple = (keys: string[]) => db.checkCabinet(keys, []).triple;

  it('finds painkiller + blood pressure medicine + water pill', () => {
    expect(triple(['voveran50', 'telma40', 'lasix40'])?.members.map((m) => [m.role, m.brand])).toEqual([
      ['painkiller', 'Voveran 50'],
      ['pressure', 'Telma 40'],
      ['diuretic', 'Lasix 40'],
    ]);
  });

  it('needs all three: any two are not enough', () => {
    expect(triple(['voveran50', 'telma40'])).toBeNull();
    expect(triple(['voveran50', 'lasix40'])).toBeNull();
    expect(triple(['telma40', 'lasix40'])).toBeNull();
  });

  it('does not count low-dose aspirin as the painkiller', () => {
    expect(triple(['ecosprin75', 'telma40', 'lasix40'])).toBeNull();
  });

  it('sees two of the three inside one box', () => {
    const members = triple(['brufen400', 'olmy-h'])?.members ?? [];
    expect(new Set(members.map((m) => m.brand)).size).toBe(2);
    expect(new Set(members.map((m) => m.role)).size).toBe(3);
  });

  it('reaches the text for the doctor', () => {
    const brands = db.getBrandsByKeys(['voveran50', 'telma40', 'lasix40']);
    const check = db.checkCabinet(brands.map((b) => b.key), []);
    const text = buildWhatsAppSummary({ ...check, personName: 'Grandpa', dateStr: '', brands, foods: [], lang: 'en' });
    expect(text).toContain('Painkiller: Voveran 50 (Diclofenac)');
    expect(text).toContain('Do not stop blood pressure medicine');
  });

  it('answers a question that would complete the three', () => {
    const us = bootNodeDb(wasm, undefined, 'us');
    expect(us.checkCabinet(us.listPeople().find((p) => p.name === 'Dad')!.brands.map((b) => b.key), []).triple).toBeNull();
    expect(askCaregiverInBrowser('Can Dad take Lasix?', us).triple?.members).toHaveLength(3);
  });
});
