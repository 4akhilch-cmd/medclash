// Localized strings for C's dose strip and cabinet header count (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface DoseStripStrings {
  doseCrossesLimit: (doseNumber: number) => string;
  overLegend: (mg: string) => string;
  medicineCount: (count: number) => string;
}

function ordinalEn(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const mod10 = n % 10;
  if (mod10 === 1) return `${n}st`;
  if (mod10 === 2) return `${n}nd`;
  if (mod10 === 3) return `${n}rd`;
  return `${n}th`;
}

function ordinalHi(n: number): string {
  if (n === 1) return 'पहली';
  if (n === 2) return 'दूसरी';
  if (n === 3) return 'तीसरी';
  if (n === 4) return 'चौथी';
  if (n === 6) return 'छठी';
  return `${n}वीं`;
}

const en: DoseStripStrings = {
  doseCrossesLimit: (n) => `${ordinalEn(n)} dose crosses limit`,
  overLegend: (mg) => `+${mg} mg over`,
  medicineCount: (n) => `${n} ${n === 1 ? 'medicine' : 'medicines'}`,
};

const hi: DoseStripStrings = {
  doseCrossesLimit: (n) => `${ordinalHi(n)} खुराक सीमा पार करती है`,
  overLegend: (mg) => `+${mg} mg ज़्यादा`,
  medicineCount: (n) => `${n} ${n === 1 ? 'दवा' : 'दवाएँ'}`,
};

const te: DoseStripStrings = {
  doseCrossesLimit: (n) => `${n}వ మోతాదు పరిమితిని దాటుతుంది`,
  overLegend: (mg) => `+${mg} mg ఎక్కువ`,
  medicineCount: (n) => `${n} ${n === 1 ? 'మందు' : 'మందులు'}`,
};

export const DOSE_STRIP_STRINGS: Record<Lang, DoseStripStrings> = { en, hi, te };
