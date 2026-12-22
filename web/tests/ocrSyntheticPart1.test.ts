// First half (strips 1–48) of the 96 synthetic strips run through the two-reading scanner.
import { describe, expect, it } from 'vitest';
import { loadSyntheticCases, runSyntheticEval } from './ocrSyntheticEval';

describe('Synthetic strip benchmark, read twice (part 1: 1–48)', () => {
  it(
    'achieves 0 Verified WRONG on synthetic strips 1–48',
    async () => {
      const all = loadSyntheticCases();
      expect(all).toHaveLength(96);
      const summary = await runSyntheticEval(all.slice(0, 48), 2);
      console.log(
        `\n[Synthetic Part 1] n=${summary.total} right=${summary.counts.verifiedRight} ` +
          `wrong=${summary.counts.verifiedWrong} confirm=${summary.counts.confirm} ` +
          `cantRead=${summary.counts.cantRead} median=${summary.medianMs}ms`
      );
      expect(summary.counts.verifiedWrong).toBe(0);
    },
    120000
  );
});
