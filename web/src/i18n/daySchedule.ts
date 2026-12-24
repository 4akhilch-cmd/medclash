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
  overnight: string;
  overnightDose: (brand: string, units: number) => string;
  // Added at end for MC-LOOK-B clean merge
  calmHeading: (person: string | null) => string;
  overHeadingNight: (subject: string) => string;
  overHeadingSlot: (subject: string, slot: string) => string;
  addsUpNote: (ingredient: string, limit: string) => string;
  soFarShort: string;
  overnightTime: string;
  emptySlotText: string;
  calmNote: string;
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
    overnight: 'Overnight',
    overnightDose: (brand, n) => `${brand}: ${n} more during the night, counted in the day total.`,
    calmHeading: (person) => (person ? `${person}'s day plan` : 'Your day plan'),
    overHeadingNight: (subject) => `${subject} goes over the limit during the night`,
    overHeadingSlot: (subject, slot) => `${subject} goes over the limit at ${slot}`,
    addsUpNote: (ing, limit) =>
      `This is what the listed doses add up to, not a plan to follow. The adult limit for ${ing} is ${limit} mg a day. Ask a pharmacist first.`,
    soFarShort: 'So far',
    overnightTime: '02:00',
    emptySlotText: 'Nothing scheduled',
    calmNote: 'Suggested times to respect spacing rules. Ask a pharmacist before following this plan.',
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
    overnight: 'रात में',
    overnightDose: (brand, n) => `${brand}: रात में ${n} और, दिन के कुल में गिनी गई है।`,
    calmHeading: (person) => (person ? `${person} की दिन की योजना` : 'दिन की योजना'),
    overHeadingNight: (subject) => `${subject} रात में सीमा से ज़्यादा ले रही हैं`,
    overHeadingSlot: (subject, slot) => `${subject} की खुराक ${slot} पर सीमा से ज़्यादा हो जाती है`,
    addsUpNote: (ing, limit) =>
      `यह लिखी गई खुराकों का जोड़ है, अपनाने की योजना नहीं। ${ing} की बड़ों की सीमा दिन में ${limit} mg है। पहले फार्मासिस्ट से पूछें।`,
    soFarShort: 'अब तक',
    overnightTime: '02:00',
    emptySlotText: 'कोई दवा नहीं',
    calmNote: 'दवाओं के बीच ज़रूरी अंतर रखने के लिए सुझाए गए समय। इस योजना को अपनाने से पहले फार्मासिस्ट से पूछें।',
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
    overnight: 'రాత్రి మధ్యలో',
    overnightDose: (brand, n) => `${brand}: రాత్రి మరో ${n}, రోజు మొత్తంలో లెక్కించాం.`,
    calmHeading: (person) => (person ? `${person} రోజువారీ ప్రణాళిక` : 'రోజువారీ ప్రణాళిక'),
    overHeadingNight: (subject) => `${subject} రాత్రి సమయంలో పరిమితిని దాటుతున్నారు`,
    overHeadingSlot: (subject, slot) => `${subject} మోతాదు ${slot} వద్ద పరిమితిని దాటుతుంది`,
    addsUpNote: (ing, limit) =>
      `ఇది నమోదు చేసిన మోతాదుల మొత్తం, పాటించాల్సిన ప్రణాళిక కాదు. ${ing} పెద్దల పరిమితి రోజుకు ${limit} mg. ముందుగా ఫార్మసిస్ట్‌ను అడగండి.`,
    soFarShort: 'ఇప్పటివరకు',
    overnightTime: '02:00',
    emptySlotText: 'ఏమీ లేదు',
    calmNote: 'మందుల మధ్య అవసరమైన వ్యవధిని పాటించడానికి సూచించిన సమయాలు. ఈ ప్రణాళికను పాటించే ముందు ఫార్మసిస్ట్‌ను అడగండి.',
  },
};

const SAMPLE_DOSE_LABELS: Record<Exclude<Lang, 'en'>, Record<string, string>> = {
  hi: {
    '1 tab after lunch': 'दोपहर के खाने के बाद 1 गोली',
    '1 tab morning': 'सुबह 1 गोली',
    '1 tab twice daily': 'दिन में 2 बार 1 गोली',
    '1 tab twice daily for joint pain': 'जोड़ों के दर्द के लिए दिन में 2 बार 1 गोली',
    '1 tab 4 times daily for fever': 'बुखार के लिए दिन में 4 बार 1 गोली',
    '1 tab 3 times daily for cold': 'सर्दी के लिए दिन में 3 बार 1 गोली',
    '1 tab before breakfast': 'नाश्ते से पहले 1 गोली',
    '1 tab at night': 'रात में 1 गोली',
    '1 cap before breakfast': 'नाश्ते से पहले 1 कैप्सूल',
    '1 tab at bedtime': 'सोने से पहले 1 गोली',
    '1 tab after breakfast': 'नाश्ते के बाद 1 गोली',
    '2 caplets 3x daily (label max)': 'दिन में 3 बार 2 कैप्लेट (लेबल की अधिकतम मात्रा)',
    '2 caplets at bedtime + 2 overnight': 'सोने से पहले 2 कैप्लेट + रात में 2',
    '1 tab empty stomach': 'खाली पेट 1 गोली',
    'as needed for knee pain': 'घुटने के दर्द के लिए ज़रूरत पड़ने पर',
    '1 tab for fever': 'बुखार के लिए 1 गोली',
    '1 tab for cold': 'सर्दी के लिए 1 गोली',
  },
  te: {
    '1 tab after lunch': 'మధ్యాహ్న భోజనం తర్వాత 1 టాబ్లెట్',
    '1 tab morning': 'ఉదయం 1 టాబ్లెట్',
    '1 tab twice daily': 'రోజుకు 2 సార్లు 1 టాబ్లెట్',
    '1 tab twice daily for joint pain': 'కీళ్ల నొప్పికి రోజుకు 2 సార్లు 1 టాబ్లెట్',
    '1 tab 4 times daily for fever': 'జ్వరానికి రోజుకు 4 సార్లు 1 టాబ్లెట్',
    '1 tab 3 times daily for cold': 'జలుబుకు రోజుకు 3 సార్లు 1 టాబ్లెట్',
    '1 tab before breakfast': 'అల్పాహారానికి ముందు 1 టాబ్లెట్',
    '1 tab at night': 'రాత్రి 1 టాబ్లెట్',
    '1 cap before breakfast': 'అల్పాహారానికి ముందు 1 క్యాప్సూల్',
    '1 tab at bedtime': 'పడుకునే ముందు 1 టాబ్లెట్',
    '1 tab after breakfast': 'అల్పాహారం తర్వాత 1 టాబ్లెట్',
    '2 caplets 3x daily (label max)': 'రోజుకు 3 సార్లు 2 క్యాప్లెట్లు (లేబుల్ గరిష్ట పరిమితి)',
    '2 caplets at bedtime + 2 overnight': 'పడుకునే ముందు 2 క్యాప్లెట్లు + రాత్రి 2',
    '1 tab empty stomach': 'ఖాళీ కడుపుతో 1 టాబ్లెట్',
    'as needed for knee pain': 'మోకాలి నొప్పికి అవసరమైనప్పుడు',
    '1 tab for fever': 'జ్వరానికి 1 టాబ్లెట్',
    '1 tab for cold': 'జలుబుకు 1 టాబ్లెట్',
  },
};

/** Display-only localization for sample household dose texts; unknown/custom texts pass through unchanged. */
export function localizeSampleDose(dose: string, lang: Lang): string {
  if (lang === 'en') return dose;
  return SAMPLE_DOSE_LABELS[lang][dose.trim()] ?? dose;
}
