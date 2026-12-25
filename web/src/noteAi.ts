// Sends a pasted note, only when the person asks, and turns the medicines AI copied from it into checkable rows.
import { MAX_NOTE_CHARS, parseNoteReading, type NoteMedicine, type NoteReading, type NoteRequest } from '../api/_lib/note';
import { parseErrorCode, type OpinionErrorCode } from '../api/_lib/schema';
import type { DoseMap } from './doseOverrides';
import { matchPastedList, type BrandSearchFn, type PasteLineResult } from './pasteList';
import { likeness } from './closeName';
import { SAMPLE_NOTES, SAMPLE_READINGS } from './noteSamples';
import type { BrandSummary } from './types';

export const NOTE_URL = '/api/read-note';
/** Slightly longer than the function's own limit, so its typed error normally arrives first. */
const CLIENT_TIMEOUT_MS = 38_000;
const MAX_CHOICES = 4;

export type NoteOutcome = { ok: true; reading: NoteReading; recorded?: boolean } | { ok: false; code: OpinionErrorCode };

export interface NoteRow extends PasteLineResult {
  medicine: NoteMedicine;
}

export interface NoteRows {
  take: NoteRow[];
  /** Named in the note, but not to be taken: stopped, an allergy, or given only in hospital. */
  notTaking: NoteMedicine[];
}

const PRIVATE_PARTS = [
  /^\s*name\s*:[^\n]*/gim,
  /\b(?:patient(?:'s)? name|patient|dob|date of birth|mrn|address|phone|mobile|email|ssn|insurance id)\s*:\s*[^\n,;.]*/gi,
  /\S+@\S+\.\S+/g,
  /\+?\d[\d ()-]{8,}\d/g,
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g,
];

/** Takes out labelled names, birth dates, phone numbers and emails before anything is sent. A name inside a sentence stays. */
export function removePrivateParts(text: string): string {
  return PRIVATE_PARTS.reduce((left, pattern) => left.replace(pattern, ' '), text).trim();
}

/** Never throws. */
export async function readNote(
  { country, text }: NoteRequest,
  { fetcher = fetch, signal }: { fetcher?: typeof fetch; signal?: AbortSignal } = {}
): Promise<NoteOutcome> {
  const sent = removePrivateParts(text).slice(0, MAX_NOTE_CHARS).trim();
  const timeout = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
  try {
    const res = await fetcher(NOTE_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ country, text: sent }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    const json = (await res.json()) as { model?: unknown; rejected?: unknown };
    if (!res.ok) return { ok: false, code: parseErrorCode(json) ?? 'busy' };
    const reading = typeof json.model === 'string' ? parseNoteReading(json, json.model, sent) : null;
    return reading ? { ok: true, reading: { ...reading, rejected: Number(json.rejected) || 0 } } : { ok: false, code: 'busy' };
  } catch {
    return { ok: false, code: 'busy' };
  }
}

/** The example note always gets an answer: a recorded one, marked as recorded, when the live AI cannot reply. */
export async function readNoteOrSample(request: NoteRequest): Promise<NoteOutcome> {
  const outcome = await readNote(request);
  if (outcome.ok || request.text !== SAMPLE_NOTES[request.country]) return outcome;
  return { ok: true, reading: SAMPLE_READINGS[request.country], recorded: true };
}

const letters = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');
const SALTS = /\b(?:sodium|potassium|hydrochloride|hcl|tartrate|succinate|er|xl|sr|calcium|besylate|maleate)\b/gi;

/** "5 mg" is 5 and "50 mcg" is 0.05. Null when there is no single plain strength. */
export function strengthInMg(strength: string): number | null {
  const m = /^\s*([\d,]+(?:\.\d+)?)\s*(mg|mcg|µg|g)?\s*$/i.exec(strength);
  if (!m) return null;
  const value = Number(m[1]!.replace(/,/g, ''));
  const unit = (m[2] ?? 'mg').toLowerCase();
  if (unit === 'g') return value * 1000;
  return unit === 'mg' ? value : value / 1000;
}

/** Products with only this ingredient, for a note that uses the ingredient's own name. The plainest name comes first. */
export function genericChoices({ name, strength }: NoteMedicine, allBrands: BrandSummary[]): { exact: boolean; brands: BrandSummary[] } {
  const wanted = letters(name.replace(SALTS, ' '));
  const salts = (name.match(SALTS) ?? []).map((s) => s.toLowerCase());
  const plainness = (b: BrandSummary) => {
    const shown = b.name.toLowerCase();
    return Number(letters(shown).includes(wanted)) + salts.filter((s) => shown.includes(s)).length;
  };
  if (wanted.length < 4) return { exact: false, brands: [] };
  const same = allBrands
    .filter((b) => b.ingredients.length === 1 && b.ingredients[0]!.name.split(/[()/]/).some((part) => letters(part.replace(SALTS, ' ')) === wanted))
    .sort((a, b) => plainness(b) - plainness(a) || a.name.length - b.name.length);
  const mg = strengthInMg(strength);
  const sized = mg === null ? [] : same.filter((b) => Math.abs((b.ingredients[0]!.mg ?? 0) - mg) < 1e-6);
  return { exact: sized.length > 0, brands: (sized.length > 0 ? sized : same).slice(0, MAX_CHOICES) };
}

/** "metprolol" is offered as metoprolol, never ticked. Null when no ingredient is one or two letters away. */
function nearestIngredient(medicine: NoteMedicine, allBrands: BrandSummary[]): NoteMedicine | null {
  const typed = letters(medicine.name.replace(SALTS, ' '));
  if (typed.length < 7) return null;
  const names = [...new Set(allBrands.flatMap((b) => b.ingredients.map((i) => i.name)))];
  const [best] = names.map((name) => ({ name, score: likeness(typed, letters(name)) })).sort((a, b) => b.score - a.score);
  return best && best.score >= 0.8 ? { ...medicine, name: best.name } : null;
}

/** "Bactrim DS" is one product, "Bactrim DS 800/160". Null when the name fits several, or when letters are left over. */
function onlyProductNamed(written: string, allBrands: BrandSummary[]): BrandSummary | null {
  const start = written.toLowerCase().replace(/\s+/g, ' ').trim();
  const fits = allBrands.filter((b) => {
    const name = b.name.toLowerCase();
    return name.startsWith(`${start} `) && !/[a-z]/.test(name.slice(start.length));
  });
  return start.length >= 5 && fits.length === 1 ? fits[0]! : null;
}

async function matchOne(
  medicine: NoteMedicine,
  search: BrandSearchFn,
  allBrands: BrandSummary[],
  searchExt?: BrandSearchFn
): Promise<PasteLineResult | null> {
  const generic = genericChoices(medicine, allBrands);
  const [first] = generic.brands;
  const written = `${medicine.name} ${medicine.strength}`.replace(/[\r\n,;|]+/g, ' ').trim();
  if (first) {
    const state = generic.exact ? 'matched' : 'confirm';
    return { id: '', raw: written, cleaned: written, state, matched: generic.exact ? first : undefined, choices: generic.brands };
  }
  const [line] = await matchPastedList(written, search, allBrands, searchExt);
  const meant = line?.state === 'not_found' ? nearestIngredient(medicine, allBrands) : null;
  if (line && meant) return { ...line, state: 'confirm', choices: genericChoices(meant, allBrands).brands };
  const only = line?.state === 'confirm' ? onlyProductNamed(written, allBrands) : null;
  return line && only ? { ...line, state: 'matched', matched: only, choices: [only] } : (line ?? null);
}

/** Matches each medicine on this device. A medicine the note is unclear about is never ticked for the person. */
export async function matchNote(
  reading: NoteReading,
  search: BrandSearchFn,
  allBrands: BrandSummary[],
  searchExt?: BrandSearchFn
): Promise<NoteRows> {
  const take: NoteRow[] = [];
  const notTaking: NoteMedicine[] = [];
  for (const [i, medicine] of reading.medicines.entries()) {
    if (medicine.status !== 'take' && medicine.status !== 'unsure') {
      notTaking.push(medicine);
      continue;
    }
    const line = await matchOne(medicine, search, allBrands, searchExt);
    if (!line) continue;
    const unsure = line.state === 'matched' && medicine.status === 'unsure';
    take.push({ ...line, id: `note-${i}`, state: unsure ? 'confirm' : line.state, medicine });
  }
  return { take, notTaking };
}

/** The daily count from the note, only for products whose strength is the one in the note. */
export function dosesFromNote(rows: NoteRow[], pickedById: Record<string, BrandSummary | null>): DoseMap {
  const doses: DoseMap = {};
  for (const { id, medicine } of rows) {
    const brand = pickedById[id];
    if (!brand || medicine.perDay === null) continue;
    const mg = strengthInMg(medicine.strength);
    const sameSize = mg === null || brand.ingredients.length !== 1 || Math.abs((brand.ingredients[0]!.mg ?? 0) - mg) < 1e-6;
    if (sameSize && medicine.perDay <= 12) doses[brand.key] = medicine.perDay;
  }
  return doses;
}
