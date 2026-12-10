import { describe, it, expect, vi } from 'vitest';
vi.stubGlobal('self', { addEventListener: () => {}, postMessage: () => {}, onmessage: null });
const { localizeForCountry } = await import('../src/relateEngine.worker');
describe('US naming', () => {
  it('renames Paracetamol to Acetaminophen in US payloads only', () => {
    const p = { chips: ['Paracetamol 500mg', 'Phenylephrine 5mg + Paracetamol 325mg'], title: 'Acetaminophen (paracetamol) twice', key: 'paracetamol' };
    expect(localizeForCountry(p, 'us')).toEqual({ chips: ['Acetaminophen 500mg', 'Phenylephrine 5mg + Acetaminophen 325mg'], title: 'Acetaminophen (paracetamol) twice', key: 'paracetamol' });
    expect(localizeForCountry(p, 'in')).toEqual(p);
  });
});
