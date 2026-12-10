import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { bootNodeDb } from '../src/db';
import { SWAP_REFUSAL_MESSAGE, buildSwapRefusal, swapRefusalText } from '../src/clinicalSafety';

const db = bootNodeDb(readFileSync(require.resolve('@relate/relate-wasm/relate_bg.wasm')), undefined, 'in');

describe('swap refusal in high-risk cabinets (queries/high_risk_cabinet.cypher)', () => {
  it('blood thinner + NSAID: MAJOR clash, no swaps, pharmacist referral', () => {
    const res = db.checkCabinet(['eliquis5mg', 'brufen400'], []);
    expect(res.clashes.some((c) => c.severity === 'major')).toBe(true);
    expect(res.swaps).toEqual([]);
    expect(res.swapRefusal?.message).toBe(SWAP_REFUSAL_MESSAGE);
    expect(res.swapRefusal?.triggers).toContain('Apixaban');
  });

  it('ARB + diuretic cabinet is refused with the reason named', () => {
    const refusal = db.swapRefusal(['cresarh', 'brufen400']);
    expect(refusal?.reasons).toContain('an ACE inhibitor or ARB together with a diuretic');
  });

  it('an ordinary cabinet still gets swap suggestions', () => {
    const res = db.checkCabinet(['dolo650', 'sinarest'], []);
    expect(res.swapRefusal).toBeNull();
    expect(res.swaps.length).toBeGreaterThan(0);
  });

  it('formats the refusal the same way as the CLI', () => {
    const refusal = buildSwapRefusal({ high_risk: true, lithium: true, triggers: ['Lithium'] });
    expect(refusal && swapRefusalText(refusal)).toBe(
      'Ask a pharmacist before changing anything in this cabinet (this cabinet contains Lithium: lithium).'
    );
    expect(buildSwapRefusal({ high_risk: false })).toBeNull();
    expect(buildSwapRefusal(undefined)).toBeNull();
  });
});
