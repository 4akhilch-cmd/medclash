// Second half (strips 49–96) of the 96 synthetic strips run through the two-reading scanner.
import { describe, expect, it } from 'vitest';
import { loadSyntheticCases, runSyntheticEval } from './ocrSyntheticEval';

describe('Synthetic strip benchmark, read twice (part 2: 49–96)', () => {
  it(
    'achieves 0 Verified WRONG on synthetic strips 49–96',
    async () => {
      const all = loadSyntheticCases();
      expect(all).toHaveLength(96);
      const summary = await runSyntheticEval(all.slice(48), 2);
      console.log(
        `\n[Synthetic Part 2] n=${summary.total} right=${summary.counts.verifiedRight} ` +
          `wrong=${summary.counts.verifiedWrong} confirm=${summary.counts.confirm} ` +
          `cantRead=${summary.counts.cantRead} median=${summary.medianMs}ms`
      );
      expect(summary.counts.verifiedWrong).toBe(0);
    },
    120000
  );
});
