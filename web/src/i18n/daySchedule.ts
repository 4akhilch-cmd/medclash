// Strings for the running total and repeat doses in the daily schedule (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface DayScheduleStrings {
  overTitle: (ingredient: string, slot: string) => string;
  overDetail: (total: string, limit: string) => string;
  withinDetail: (ingredient: string, total: string, limit: string) => string;
  soFar: (ingredient: string, mg: string) => string;
  overHere: string;
  nextDose: string;
  unplaced: (brand: string, count: number) => string;
  noDoses: string;
}

export const DAY_SCHEDULE_STRINGS: Record<Lang, DayScheduleStrings> = {
  en: {
    overTitle: (ing, slot) => `${ing} goes over the adult limit at: ${slot}`,
    overDetail: (total, limit) =>
      `These doses add up to ${total} mg in a day. The adult limit is ${limit} mg. Don't follow this day as it is: ask a pharmacist or doctor before taking both.`,
    withinDetail: (ing, total, limit) =>
      `${ing} is in more than one medicine: ${total} mg over this day. The adult limit is ${limit} mg.`,
    soFar: (ing, mg) => `${ing} so far: ${mg} mg`,
    overHere: 'over the limit',
    nextDose: 'Next dose',
    unplaced: (brand, n) =>
      `${brand}: ${n} more ${n === 1 ? 'dose' : 'doses'} a day not shown, because no time here keeps the gaps our data asks for. Ask a pharmacist when to take it.`,
    noDoses: 'Each medicine is shown once, because no doses were entered. Follow your prescription for how often to take it.',
  },
  hi: {
    overTitle: (ing, slot) => `${ing} बड़ों की सीमा से ज़्यादा हो जाती है, समय: ${slot}`,
    overDetail: (total, limit) =>
      `इन खुराकों को जोड़कर एक दिन में ${total} mg होता है। बड़ों की सीमा ${limit} mg है। इस शेड्यूल को ऐसे ही न अपनाएँ: दोनों लेने से पहले फार्मासिस्ट या डॉक्टर से पूछें।`,
    withinDetail: (ing, total, limit) =>
      `${ing} एक से ज़्यादा दवाओं में है: इस दिन कुल ${total} mg। बड़ों की सीमा ${limit} mg है।`,
    soFar: (ing, mg) => `अब तक ${ing}: ${mg} mg`,
    overHere: 'सीमा से ज़्यादा',
    nextDose: 'अगली खुराक',
    unplaced: (brand, n) =>
      `${brand}: रोज़ की ${n} और खुराक यहाँ नहीं दिखाई गई, क्योंकि कोई समय ज़रूरी अंतर नहीं रखता। कब लेनी है, फार्मासिस्ट से पूछें।`,
    noDoses: 'हर दवा एक ही बार दिखाई गई है, क्योंकि खुराक दर्ज नहीं है। कितनी बार लेनी है, इसके लिए डॉक्टर का पर्चा देखें।',
  },
  te: {
    overTitle: (ing, slot) => `${ing} పెద్దల పరిమితిని దాటే సమయం: ${slot}`,
    overDetail: (total, limit) =>
      `ఈ మోతాదులన్నీ కలిపి రోజుకు ${total} mg అవుతుంది. పెద్దల పరిమితి ${limit} mg. ఈ షెడ్యూల్‌ను ఇలాగే పాటించకండి: రెండూ తీసుకునే ముందు ఫార్మసిస్ట్ లేదా డాక్టర్‌ను అడగండి.`,
    withinDetail: (ing, total, limit) =>
      `${ing} ఒకటి కంటే ఎక్కువ మందుల్లో ఉంది: ఈ రోజు మొత్తం ${total} mg. పెద్దల పరిమితి ${limit} mg.`,
    soFar: (ing, mg) => `ఇప్పటివరకు ${ing}: ${mg} mg`,
    overHere: 'పరిమితి దాటింది',
    nextDose: 'తర్వాతి మోతాదు',
    unplaced: (brand, n) =>
      `${brand}: రోజుకు మరో ${n} మోతాదు ఇక్కడ చూపలేదు, ఎందుకంటే ఏ సమయమూ అవసరమైన వ్యవధిని ఇవ్వడం లేదు. ఎప్పుడు తీసుకోవాలో ఫార్మసిస్ట్‌ను అడగండి.`,
    noDoses: 'మోతాదులు నమోదు చేయలేదు కాబట్టి ప్రతి మందును ఒక్కసారే చూపాం. ఎన్నిసార్లు తీసుకోవాలో డాక్టర్ రాసిన చీటీ చూడండి.',
  },
};
