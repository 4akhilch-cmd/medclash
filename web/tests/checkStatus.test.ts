import { describe, expect, it } from 'vitest';
import { brandSig, checkStatus } from '../src/checkStatus';

const MOM = ['dolo650', 'sinarest'];
const now = brandSig('Mom', MOM, []);

describe('checkStatus', () => {
  it('is empty with no medicines', () => {
    expect(checkStatus(0, brandSig('Custom', [], ['alcohol']), '', '')).toBe('empty');
  });
  it.each([
    ['medicines', brandSig('Mom', ['sinarest'], [])],
    ['foods', brandSig('Mom', MOM, ['alcohol'])],
    ['person, whose doses set the daily total', brandSig('Custom', MOM, [])],
  ])('is checking while the last result was for other %s', (_what, checkedFor) => {
    expect(checkStatus(2, now, checkedFor, '')).toBe('checking');
  });
  it('is done only when the result matches the cabinet', () => {
    expect(checkStatus(2, now, now, '')).toBe('done');
  });
  it('is failed when the check for this cabinet failed, and recovers for another', () => {
    expect(checkStatus(2, now, '', now)).toBe('failed');
    expect(checkStatus(1, brandSig('Custom', ['dolo650'], []), '', now)).toBe('checking');
  });
});
