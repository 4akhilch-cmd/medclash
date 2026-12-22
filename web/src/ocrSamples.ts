// Synthetic sample strips shipped with the app (drawn by web/scripts/make-scan-samples.mjs, not real packs).
import type { CountryCode } from './types';

export interface SampleStrip {
  id: string;
  label: string;
  subtitle: string;
  imageUrl: string;
  /** True for the sample whose strength is deliberately hidden by glare. */
  hard?: boolean;
}

function sample(id: string, label: string, subtitle: string, hard = false): SampleStrip {
  return { id, label, subtitle, imageUrl: `/samples/${id}.png`, hard };
}

export const SAMPLE_STRIPS: SampleStrip[] = [
  sample('dolo-650', 'Dolo 650', 'Paracetamol 650 mg'),
  sample('ecosprin-75', 'Ecosprin 75', 'Aspirin 75 mg'),
  sample('sinarest', 'Sinarest', 'Paracetamol 500 mg + more'),
  sample('ecosprin-glare', 'Ecosprin, glare', 'Strength hidden by glare', true),
];

export const US_SAMPLE_STRIPS: SampleStrip[] = [
  sample('tylenol-500', 'Tylenol Extra Strength', 'Acetaminophen 500 mg'),
  sample('nyquil', 'NyQuil Severe Cold & Flu', 'Acetaminophen 325 mg + more'),
  sample('plavix-75', 'Plavix 75', 'Clopidogrel 75 mg'),
  sample('eliquis-glare', 'Eliquis, glare', 'Strength hidden by glare', true),
];

export const SAMPLE_STRIPS_BY_COUNTRY: Record<CountryCode, SampleStrip[]> = {
  in: SAMPLE_STRIPS,
  us: US_SAMPLE_STRIPS,
};
