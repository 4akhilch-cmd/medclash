// Build-time preview list of the default sample cabinet so first paint shows the story at once.
// Never contains clash results, counts or safety claims — only neutral sample names before the real check runs.
import type { CountryCode, PersonItem } from './types';

export type BootStage = 'wasm' | 'data' | 'check';

export interface BootProgress {
  readonly stage: BootStage;
  readonly percent: number;
  readonly loadedBytes: number;
  readonly totalBytes: number;
}

export const INITIAL_BOOT_PROGRESS: BootProgress = {
  stage: 'wasm',
  percent: 0,
  loadedBytes: 0,
  totalBytes: 0,
};

/** Maps real WASM download bytes and boot stages to an honest 0..100 percentage. */
export function computeBootPercent(stage: BootStage, loadedBytes: number, totalBytes: number): number {
  if (stage === 'check') return 96;
  if (stage === 'data') return 88;
  if (totalBytes <= 0) return loadedBytes > 0 ? 10 : 0;
  const ratio = Math.max(0, Math.min(1, loadedBytes / totalBytes));
  return Math.round(ratio * 82);
}

export interface PreviewPack {
  readonly defaultPerson: string;
  readonly people: readonly PersonItem[];
  readonly brandNames: readonly string[];
  readonly pairNames: readonly [string, string];
}

function stubBrands(names: readonly string[]) {
  return names.map((name, i) => ({
    key: `preview-${i}`,
    name,
    dose: '',
    since: '',
  }));
}

const IN_PACK: PreviewPack = {
  defaultPerson: 'Mom',
  people: [
    { name: 'Mom', age: 64, brands: stubBrands(['Dolo 650', 'Pan 40', 'Sinarest']) },
    { name: 'Dad', age: 67, brands: stubBrands(['Atorva 10', 'Clopilet 75', 'Omez 20']) },
    { name: 'Grandpa', age: 72, brands: stubBrands(['Ecosprin 75', 'Glycomet 500', 'Lasix 40', 'Telma 40', 'Voveran 50']) },
  ],
  brandNames: ['Dolo 650', 'Pan 40', 'Sinarest'],
  pairNames: ['Dolo 650', 'Sinarest'],
};

const US_PACK: PreviewPack = {
  defaultPerson: 'Mom',
  people: [
    {
      name: 'Mom',
      age: 46,
      brands: stubBrands(['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu', 'Synthroid 50', 'Tums Regular Strength 500']),
    },
    { name: 'Dad', age: 49, brands: stubBrands(['Advil 200', 'Glucophage 500', 'Micardis 40']) },
    {
      name: 'Grandpa',
      age: 72,
      brands: stubBrands(['Bayer Low Dose Aspirin 81', 'Lasix 40', 'Lipitor 20', 'Plavix 75', 'Prilosec OTC 20']),
    },
  ],
  brandNames: ['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu', 'Synthroid 50', 'Tums Regular Strength 500'],
  pairNames: ['Tylenol Extra Strength 500', 'NyQuil Severe Cold & Flu'],
};

export const BOOT_PREVIEW_PACKS: Record<CountryCode, PreviewPack> = {
  in: IN_PACK,
  us: US_PACK,
};

export interface BootPreview {
  readonly people: readonly PersonItem[];
  readonly activePerson: string;
  readonly brandNames: readonly string[];
  readonly pairNames: readonly [string, string] | null;
  readonly isCustomLink: boolean;
}

/** Returns the neutral sample preview for the initial country and URL hash. */
export function getBootPreview(country: CountryCode, hash?: string): BootPreview {
  const pack = BOOT_PREVIEW_PACKS[country];
  const rawHash = hash ?? (typeof window !== 'undefined' ? window.location.hash : '');
  const params = new URLSearchParams(rawHash.replace(/^#/, ''));
  if (params.has('cabinet')) {
    return {
      people: pack.people,
      activePerson: 'Custom',
      brandNames: [],
      pairNames: null,
      isCustomLink: true,
    };
  }
  const personParam = params.get('person')?.toLowerCase();
  const matched = personParam ? pack.people.find((p) => p.name.toLowerCase() === personParam) : null;
  if (matched && matched.name !== pack.defaultPerson) {
    return {
      people: pack.people,
      activePerson: matched.name,
      brandNames: matched.brands.map((b) => b.name),
      pairNames: null,
      isCustomLink: false,
    };
  }
  return {
    people: pack.people,
    activePerson: pack.defaultPerson,
    brandNames: pack.brandNames,
    pairNames: pack.pairNames,
    isCustomLink: false,
  };
}
