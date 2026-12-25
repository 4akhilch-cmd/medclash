// Runs the full on-device two-pass strip scan: OCR x2, graph matching, verdict, and cropped ink visuals.
import { classifyExtCandidates } from './brandsExtMatch';
import { buildCatalogue } from './ocrNameMatch';
import type { ScanStage, StripReader } from './ocrReader';
import type { StripReadings } from './ocrTypes';
import { judgeScan, type ScannedMedicine } from './ocrVerdict';
import { preparePhotoVisuals, type PreparedPhoto } from './ocrVisual';
import { cleanPastedEntry, splitPastedLines } from './pasteList';
import type { MedClashWorkerClient } from './workerClient';

export interface ScanOutcome {
  strip: StripReadings;
  medicines: ScannedMedicine[];
  visuals: PreparedPhoto;
}

export interface RunScanParams {
  db: MedClashWorkerClient;
  reader: StripReader<string>;
  sourceUrl: string;
  onStage: (stage: ScanStage) => void;
}

async function fallbackExtOcr(db: MedClashWorkerClient, text: string): Promise<ScannedMedicine[]> {
  if (typeof db.searchExtBrands !== 'function') return [];
  const out: ScannedMedicine[] = [];
  const seen = new Set<string>();
  for (const line of splitPastedLines(text).slice(0, 6)) {
    const cleaned = cleanPastedEntry(line);
    if (cleaned.length < 3) continue;
    const ext = classifyExtCandidates(cleaned, await db.searchExtBrands(cleaned, 8));
    if (ext.choices.length === 0) continue;
    const top = ext.choices[0]!;
    if (seen.has(top.key)) continue;
    seen.add(top.key);
    out.push({ id: `ext-${top.key}`, state: 'confirm', reason: 'partial', options: ext.choices, evidence: [null, null] });
  }
  return out;
}

/** Executes both local OCR passes, queries the local graph for each pass, and judges agreement. */
export async function runTwoPassScan({
  db,
  reader,
  sourceUrl,
  onStage,
}: RunScanParams): Promise<ScanOutcome> {
  const strip = await reader.read(sourceUrl, onStage);
  const [r0, r1] = strip.readings;
  const [brands, m0, m1] = await Promise.all([
    db.getAllBrands(),
    db.extractOcrBrands(r0.text, 8),
    db.extractOcrBrands(r1.text, 8),
  ]);
  const catalogue = buildCatalogue(brands);
  const judged = judgeScan({ strip, matches: [m0, m1], catalogue });
  const medicines = judged.length > 0 ? judged : await fallbackExtOcr(db, `${r0.text}\n${r1.text}`);
  const visuals = await preparePhotoVisuals(sourceUrl, strip, medicines);
  return { strip, medicines, visuals };
}
