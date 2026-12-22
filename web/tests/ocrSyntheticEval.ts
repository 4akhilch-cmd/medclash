// Evaluates the two-reading scanner on the 96 synthetic strips in web/tests/fixtures/scan/.
import fs from 'node:fs';
import path from 'node:path';
import type { ScannedMedicine } from '../src/ocrVerdict';
import { bootGraph, createNodeStripReader, judge, type NodeGraph, webDir } from './ocrNodeIo';

export interface SyntheticCase {
  file: string;
  condition: string;
  pack: 'in' | 'us';
  truth: string | null;
}

export type SyntheticBucket = 'verifiedRight' | 'verifiedWrong' | 'confirm' | 'cantRead';

export interface SyntheticSummary {
  total: number;
  counts: Record<SyntheticBucket, number>;
  byCondition: Record<string, Record<SyntheticBucket, number>>;
  wrongFiles: string[];
  medianMs: number;
  meanMs: number;
  maxMs: number;
}

const FIXTURE_DIR = path.join(webDir, 'tests', 'fixtures', 'scan');

export function loadSyntheticCases(): SyntheticCase[] {
  const raw = fs.readFileSync(path.join(FIXTURE_DIR, 'labels.json'), 'utf8');
  return JSON.parse(raw) as SyntheticCase[];
}

function classifySynthetic(truth: string | null, meds: ScannedMedicine[]): SyntheticBucket {
  if (meds.length === 0) return 'cantRead';
  const verified = meds.filter((m) => m.state === 'verified');
  if (verified.length === 0) return 'confirm';
  const allRight = truth !== null && verified.every((m) => m.options[0]?.key === truth);
  return allRight ? 'verifiedRight' : 'verifiedWrong';
}

function emptyCounts(): Record<SyntheticBucket, number> {
  return { verifiedRight: 0, verifiedWrong: 0, confirm: 0, cantRead: 0 };
}

export async function runSyntheticEval(
  cases: SyntheticCase[],
  workerCount = 2
): Promise<SyntheticSummary> {
  const graphs: Record<'in' | 'us', NodeGraph> = { in: bootGraph('in'), us: bootGraph('us') };
  const readers = await Promise.all(Array.from({ length: workerCount }, () => createNodeStripReader()));
  const counts = emptyCounts();
  const byCondition: Record<string, Record<SyntheticBucket, number>> = {};
  const wrongFiles: string[] = [];
  const times: number[] = [];
  let cursor = 0;

  try {
    await Promise.all(
      readers.map(async (reader) => {
        while (cursor < cases.length) {
          const item = cases[cursor++]!;
          const t0 = performance.now();
          const strip = await reader.read(path.join(FIXTURE_DIR, item.file));
          const meds = judge(strip, graphs[item.pack]);
          const elapsed = Math.round(performance.now() - t0);
          times.push(elapsed);
          const bucket = classifySynthetic(item.truth, meds);
          counts[bucket]++;
          const cond = (byCondition[item.condition] ??= emptyCounts());
          cond[bucket]++;
          if (bucket === 'verifiedWrong') {
            wrongFiles.push(`${item.file} -> ${meds.map((m) => m.options[0]?.key).join(',')}`);
          }
        }
      })
    );
  } finally {
    await Promise.all(readers.map((r) => r.close()));
  }

  times.sort((a, b) => a - b);
  const medianMs = times[Math.floor(times.length / 2)] ?? 0;
  const meanMs = Math.round(times.reduce((s, t) => s + t, 0) / Math.max(1, times.length));
  return { total: cases.length, counts, byCondition, wrongFiles, medianMs, meanMs, maxMs: times[times.length - 1] ?? 0 };
}
