// First half (photos 1–19) of the 38 real photos run through the actual two-reading scanner.
import { describe, expect, it } from 'vitest';
import { listLabeledRealPhotos, runRealPhotosEval } from './ocrRealPhotosEval';

describe('Two-reading scanner on real photos (part 1: 1–19)', () => {
  it(
    'produces zero Verified WRONG outcomes on photos 1–19',
    async () => {
      const all = listLabeledRealPhotos();
      expect(all.length).toBeGreaterThanOrEqual(38);
      const half = Math.ceil(all.length / 2);
      const summary = await runRealPhotosEval(all.slice(0, half), 'in', 2);
      console.log(
        `\n[Two-Reading Real Part 1] n=${summary.total} right=${summary.counts.verifiedRight} ` +
          `wrong=${summary.counts.verifiedWrong} confirmRight=${summary.counts.confirmRight} ` +
          `confirmWrong=${summary.counts.confirmWrong} cantRead=${summary.counts.cantRead} ` +
          `median=${summary.medianMs}ms`
      );
      expect(summary.counts.verifiedWrong).toBe(0);
    },
    120000
  );
});
