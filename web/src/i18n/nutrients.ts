// Copy for the vitamins and supplements daily total in en / hi / te.
import type { Lang } from '../i18n';
import type { NutrientUnknownReason } from '../nutrientTotals';

export interface NutrientStrings {
  readonly heading: string;
  readonly overTitle: (nutrient: string) => string;
  readonly perDay: (total: string, limit: string) => string;
  readonly oneOfEach: (total: string, limit: string) => string;
  readonly from: string;
  readonly advice: string;
  readonly notesTitle: (n: number) => string;
  readonly withinLine: (nutrient: string, total: string, limit: string) => string;
  readonly unknownLine: (nutrient: string, reason: string) => string;
  readonly reasons: Record<NutrientUnknownReason, string>;
  readonly source: string;
  readonly noOtherClash: string;
}

export const NUTRIENT_STRINGS: Record<Lang, NutrientStrings> = {
  en: {
    heading: 'Vitamins and supplements',
    overTitle: (n) => `${n}: above the general adult limit`,
    perDay: (t, l) => `${t} a day. The limit is ${l}.`,
    oneOfEach: (t, l) => `Just one of each adds up to ${t}. The daily limit is ${l}.`,
    from: 'From',
    advice: 'Some people take more on a doctor’s advice. If nobody advised it, ask a doctor or pharmacist.',
    notesTitle: (n) => `${n} more shared ${n === 1 ? 'nutrient' : 'nutrients'}`,
    withinLine: (n, t, l) => `${n}: ${t} a day, limit ${l}`,
    unknownLine: (n, r) => `${n}: total not known, ${r}`,
    reasons: {
      no_limit: 'no official upper limit',
      missing_strength: 'a strength is not confirmed',
      missing_dose: 'set how many a day',
    },
    source: 'Limit from',
    noOtherClash: 'No other clash found in our data',
  },
  hi: {
    heading: 'विटामिन और सप्लीमेंट',
    overTitle: (n) => `${n}: वयस्कों की सामान्य सीमा से ज़्यादा`,
    perDay: (t, l) => `दिन में ${t}। सीमा ${l} है।`,
    oneOfEach: (t, l) => `हर एक की सिर्फ़ एक खुराक मिलाकर ${t} होती है। रोज़ की सीमा ${l} है।`,
    from: 'किनसे',
    advice: 'कुछ लोग डॉक्टर की सलाह पर ज़्यादा लेते हैं। अगर किसी ने सलाह नहीं दी है, तो डॉक्टर या फार्मासिस्ट से पूछें।',
    notesTitle: (n) => `${n} और साझा पोषक तत्व`,
    withinLine: (n, t, l) => `${n}: दिन में ${t}, सीमा ${l}`,
    unknownLine: (n, r) => `${n}: कुल मात्रा पता नहीं, ${r}`,
    reasons: {
      no_limit: 'कोई आधिकारिक ऊपरी सीमा नहीं',
      missing_strength: 'एक की मात्रा पक्की नहीं',
      missing_dose: 'दिन में कितनी, यह चुनें',
    },
    source: 'सीमा का स्रोत',
    noOtherClash: 'हमारे डेटा में कोई और टकराव नहीं मिला',
  },
  te: {
    heading: 'విటమిన్లు, సప్లిమెంట్లు',
    overTitle: (n) => `${n}: పెద్దల సాధారణ పరిమితి కంటే ఎక్కువ`,
    perDay: (t, l) => `రోజుకు ${t}. పరిమితి ${l}.`,
    oneOfEach: (t, l) => `ఒక్కొక్కటి ఒకసారి తీసుకున్నా మొత్తం ${t}. రోజు పరిమితి ${l}.`,
    from: 'వీటి నుంచి',
    advice: 'కొందరు డాక్టర్ సలహాతో ఎక్కువ తీసుకుంటారు. ఎవరూ సలహా ఇవ్వకపోతే డాక్టర్ లేదా ఫార్మసిస్ట్‌ను అడగండి.',
    notesTitle: (n) => `మరో ${n} ఉమ్మడి పోషకాలు`,
    withinLine: (n, t, l) => `${n}: రోజుకు ${t}, పరిమితి ${l}`,
    unknownLine: (n, r) => `${n}: మొత్తం తెలియదు, ${r}`,
    reasons: {
      no_limit: 'అధికారిక గరిష్ఠ పరిమితి లేదు',
      missing_strength: 'ఒకదాని మోతాదు నిర్ధారణ కాలేదు',
      missing_dose: 'రోజుకు ఎన్నో ఎంచుకోండి',
    },
    source: 'పరిమితి మూలం',
    noOtherClash: 'మా డేటాలో మరే ఘర్షణ కనబడలేదు',
  },
};
