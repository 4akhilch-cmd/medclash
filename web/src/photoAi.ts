// Sends one photo, only when the person chose AI reading, and turns the names it copied into checkable list rows.
import {
  parsePhotoReading,
  type PhotoMedicine,
  type PhotoReading,
  type PhotoRequest,
} from '../api/_lib/photo';
import { parseErrorCode, type OpinionErrorCode } from '../api/_lib/schema';
import { matchPastedList, type BrandSearchFn, type PasteLineResult } from './pasteList';
import type { BrandSummary, CountryCode } from './types';

export const PHOTO_URL = '/api/read-photo';
/** Slightly longer than the function's own limit, so its typed error normally arrives first. */
const CLIENT_TIMEOUT_MS = 38_000;
const MAX_SIDE = 1600;

export type PhotoOutcome = { ok: true; reading: PhotoReading } | { ok: false; code: OpinionErrorCode };

/** Resizes to what the reader needs. Redrawing also drops hidden photo details such as the location. */
export async function preparePhoto(url: string, country: CountryCode): Promise<PhotoRequest> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight, 1));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { country, mimeType: 'image/jpeg', data: canvas.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '' };
}

/** Never throws. */
export async function readPhoto(
  request: PhotoRequest,
  { fetcher = fetch, signal }: { fetcher?: typeof fetch; signal?: AbortSignal } = {}
): Promise<PhotoOutcome> {
  const timeout = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
  try {
    const res = await fetcher(PHOTO_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const json = (await res.json()) as { model?: unknown };
    if (!res.ok) return { ok: false, code: parseErrorCode(json) ?? 'busy' };
    const reading = typeof json.model === 'string' ? parsePhotoReading(json, json.model) : null;
    return reading ? { ok: true, reading } : { ok: false, code: 'busy' };
  } catch {
    return { ok: false, code: 'busy' };
  }
}

/** "Dolo 650" + "650 mg" stays "Dolo 650"; "Siofor" + "500 mg" becomes "Siofor 500 mg". */
export function printedName({ name, strength }: PhotoMedicine): string {
  const numbers: string[] = strength.match(/\d+(?:\.\d+)?/g) ?? [];
  const nameNumbers: string[] = name.match(/\d+(?:\.\d+)?/g) ?? [];
  const missing = numbers.length > 0 && !numbers.every((n) => nameNumbers.includes(n));
  return `${name}${missing ? ` ${strength}` : ''}`.replace(/[\r\n,;|]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Matches each name on this device. A name the AI was unsure of is never treated as an exact match. */
export async function matchPhotoNames(
  medicines: PhotoMedicine[],
  searchBrands: BrandSearchFn,
  allBrands: BrandSummary[],
  searchExt?: BrandSearchFn
): Promise<PasteLineResult[]> {
  const rows: PasteLineResult[] = [];
  for (const [i, medicine] of medicines.entries()) {
    const [line] = await matchPastedList(printedName(medicine), searchBrands, allBrands, searchExt);
    if (!line) continue;
    const unsure = line.state === 'matched' && !medicine.clear;
    rows.push({ ...line, id: `photo-${i}`, state: unsure ? 'confirm' : line.state });
  }
  return rows;
}
