// Runs the full on-device two-pass strip scan: OCR x2, graph matching, verdict, and cropped ink visuals.
import { buildCatalogue } from './ocrNameMatch';
import type { ScanStage, StripReader } from './ocrReader';
import type { StripReadings } from './ocrTypes';
import { judgeScan, type ScannedMedicine } from './ocrVerdict';
import { preparePhotoVisuals, type PreparedPhoto } from './ocrVisual';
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
  const medicines = judgeScan({ strip, matches: [m0, m1], catalogue });
  const visuals = await preparePhotoVisuals(sourceUrl, strip, medicines);
  return { strip, medicines, visuals };
}
