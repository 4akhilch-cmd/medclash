// Short plain-language strings for the cabinet dose steppers (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface DoseStepperStrings {
  changeDose: string;
  doseSummary: (count: number | null) => string;
  tabletsPerDay: string;
  notSet: string;
  decrease: (brand: string) => string;
  increase: (brand: string) => string;
  stepperGroup: (brand: string) => string;
  sessionNote: string;
}

const en: DoseStepperStrings = {
  changeDose: 'Change dose',
  doseSummary: (n) => (n === null ? 'Not set · Change dose' : `${n}/day · Change dose`),
  tabletsPerDay: 'Tablets a day:',
  notSet: 'not set',
  decrease: (b) => `Decrease tablets a day for ${b}`,
  increase: (b) => `Increase tablets a day for ${b}`,
  stepperGroup: (b) => `Tablets a day for ${b}`,
  sessionNote: 'For this session only. Follow your doctor or pharmacist.',
};

const hi: DoseStepperStrings = {
  changeDose: 'खुराक बदलें',
  doseSummary: (n) => (n === null ? 'तय नहीं · खुराक बदलें' : `${n}/दिन · खुराक बदलें`),
  tabletsPerDay: 'रोज़ की गोलियाँ:',
  notSet: 'तय नहीं',
  decrease: (b) => `${b} की रोज़ की गोलियाँ घटाएँ`,
  increase: (b) => `${b} की रोज़ की गोलियाँ बढ़ाएँ`,
  stepperGroup: (b) => `${b} की रोज़ की गोलियाँ`,
  sessionNote: 'सिर्फ़ इसी बार के लिए। डॉक्टर या फार्मासिस्ट की सलाह मानें।',
};

const te: DoseStepperStrings = {
  changeDose: 'మోతాదు మార్చండి',
  doseSummary: (n) => (n === null ? 'నమోదు కాలేదు · మోతాదు మార్చండి' : `రోజుకు ${n} · మోతాదు మార్చండి`),
  tabletsPerDay: 'రోజుకు మాత్రలు:',
  notSet: 'నమోదు కాలేదు',
  decrease: (b) => `${b} రోజువారీ మాత్రలు తగ్గించండి`,
  increase: (b) => `${b} రోజువారీ మాత్రలు పెంచండి`,
  stepperGroup: (b) => `${b} రోజువారీ మాత్రలు`,
  sessionNote: 'ఈ సెషన్‌కు మాత్రమే. డాక్టర్ లేదా ఫార్మసిస్ట్ సూచన పాటించండి.',
};

export const DOSE_STEPPER_STRINGS: Record<Lang, DoseStepperStrings> = { en, hi, te };
