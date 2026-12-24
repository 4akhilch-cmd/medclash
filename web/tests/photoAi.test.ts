import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import type { PhotoMedicine } from '../api/_lib/photo';
import { bootNodeDb } from '../src/db';
import { initialPastePicks } from '../src/pasteList';
import { matchPhotoNames, printedName, readPhoto } from '../src/photoAi';

const here = path.dirname(fileURLToPath(import.meta.url));
const db = bootNodeDb(fs.readFileSync(path.resolve(here, '../node_modules/@relate/relate-wasm/relate_bg.wasm')), undefined, 'in');
const med = (name: string, strength = '', clear = true): PhotoMedicine => ({ name, strength, ingredient: '', clear });
const match = (list: PhotoMedicine[]) => matchPhotoNames(list, (q, n = 6) => db.searchBrands(q, n).results, db.getAllBrands());
const request = { country: 'in', mimeType: 'image/jpeg', data: 'A' } as const;

describe('AI photo reading', () => {
  it('joins the strength only when the name lacks it', () => {
    expect(printedName(med('Dolo 650', '650 mg'))).toBe('Dolo 650');
    expect(printedName(med('Siofor', '500 mg'))).toBe('Siofor 500 mg');
    expect(printedName(med('A, B; C\nD'))).toBe('A B C D');
  });

  it('matches several packs from one photo and keeps the unknown one visible', async () => {
    const rows = await match([med('DOLO', '650 mg'), med('Sinarest'), med('Zzqxv Forte')]);
    expect(rows.map((r) => r.state)).toEqual(['matched', 'matched', 'not_found']);
    expect(Object.values(initialPastePicks(rows, [])).filter(Boolean)).toHaveLength(2);
  });

  it('never pre-selects a name the AI was unsure of', async () => {
    const rows = await match([med('Dolo 650', '', false)]);
    expect(rows[0]?.state).toBe('confirm');
    expect(rows[0]?.choices[0]?.name).toBe('Dolo 650');
    expect(initialPastePicks(rows, [])).toEqual({ 'photo-0': null });
  });

  it('never throws: errors and bad answers become a typed failure', async () => {
    const reply = (body: unknown, status = 200) => ({ fetcher: vi.fn().mockResolvedValue(Response.json(body, { status })) });
    expect(await readPhoto(request, { fetcher: vi.fn().mockRejectedValue(new Error('offline')) })).toEqual({ ok: false, code: 'busy' });
    expect(await readPhoto(request, reply({ error: 'rate_limited' }, 429))).toEqual({ ok: false, code: 'rate_limited' });
    expect(await readPhoto(request, reply({ model: 'm', medicines: 'x' }))).toEqual({ ok: false, code: 'busy' });
    expect(await readPhoto(request, reply({ model: 'm', medicines: [med('X')], unreadable: 0 }))).toMatchObject({ ok: true });
  });
});
