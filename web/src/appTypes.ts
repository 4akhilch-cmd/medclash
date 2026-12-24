// Small UI types shared between App, hooks and components.
import type { CaregiverAnswer } from './caregiverAsk';

export type ResultsTab = 'checker' | 'schedule' | 'explorer' | 'doctor';

export type StorageMode = 'opfs' | 'memory';

export interface CabinetPanelActions {
  linkCopied: boolean;
  shareLink: () => void;
  downloadCypher: () => void;
  resetDemo: () => void;
  householdMutated: (personName?: string) => void;
  askCaregiver: (question: string) => Promise<CaregiverAnswer>;
}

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
