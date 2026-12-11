// Small UI types shared between App, hooks and components.
export type ResultsTab = 'checker' | 'schedule' | 'explorer';

export type StorageMode = 'opfs' | 'memory';

/** Summary of the last applied swap, shown in the "Applied swap" banner. */
export interface SwapDiff {
  oldKey: string;
  newKey: string;
  fromBrand: string;
  toBrand: string;
  beforeClashes: number;
  afterClashes: number;
  elapsedMs: number;
}
