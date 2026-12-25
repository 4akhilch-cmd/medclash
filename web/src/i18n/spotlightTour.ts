// Localized copy for the 6-step in-place spotlight tour in English, Hindi, and Telugu.
import type { Lang } from '../i18n';

export interface SpotlightTourStrings {
  readonly buttonLabel: string;
  readonly dialogLabel: string;
  readonly stepCounter: (current: number, total: number) => string;
  readonly next: string;
  readonly done: string;
  readonly back: string;
  readonly skip: string;
  readonly steps: readonly [string, string, string, string, string, string];
}

const EN: SpotlightTourStrings = {
  buttonLabel: 'Take the tour',
  dialogLabel: 'Guided tour of MedClash',
  stepCounter: (current, total) => `${current} of ${total}`,
  next: 'Next',
  done: 'Done',
  back: 'Back',
  skip: 'Skip',
  steps: [
    "This is one person's whole medicine shelf. Mom's four medicines.",
    'Two of them hold the same drug. The tenth dose of the day crosses the adult limit.',
    'Google Gemini reviews the same shelf on its own, and every finding is marked confirmed, AI only, or graph only.',
    'Here is the proof: both boxes lead to the same ingredient. Follow any medicine yourself.',
    'We tested the AI on ten full shelves. It misses what the graph finds, and the graph misses what it finds.',
    'One page to take to the pharmacist, and it works offline.',
  ],
};

const HI: SpotlightTourStrings = {
  buttonLabel: 'टूर देखें',
  dialogLabel: 'MedClash का संक्षिप्त टूर',
  stepCounter: (current, total) => `${total} में से ${current}`,
  next: 'आगे',
  done: 'पूरा हुआ',
  back: 'पीछे',
  skip: 'छोड़ें',
  steps: [
    'यह एक व्यक्ति की पूरी दवा अलमारी है। माँ की चार दवाइयाँ।',
    'इनमें से दो में एक ही दवा है। दिन की दसवीं खुराक वयस्क सीमा पार कर देती है।',
    'Google Gemini इसी अलमारी की अलग से जाँच करता है, और हर निष्कर्ष पर पक्का, केवल AI, या केवल ग्राफ़ लिखा होता है।',
    'यहाँ प्रमाण है: दोनों डिब्बे एक ही सामग्री तक जाते हैं। किसी भी दवा का रास्ता खुद देखें।',
    'हमने दस पूरी अलमारियों पर AI को परखा। जो ग्राफ़ पकड़ता है वह AI से छूटता है, और जो AI पकड़ता है वह ग्राफ़ से छूटता है।',
    'फार्मासिस्ट को दिखाने के लिए एक पेज, और यह ऑफ़लाइन भी चलता है।',
  ],
};

const TE: SpotlightTourStrings = {
  buttonLabel: 'టూర్ చూడండి',
  dialogLabel: 'MedClash గైడెడ్ టూర్',
  stepCounter: (current, total) => `${total} లో ${current}`,
  next: 'తదుపరి',
  done: 'పూర్తయింది',
  back: 'వెనుకకు',
  skip: 'దాటవేయి',
  steps: [
    'ఇది ఒక వ్యక్తి పూర్తి మందుల షెల్ఫ్. అమ్మ నాలుగు మందులు.',
    'వాటిలో రెండింటిలో ఒకే మందు ఉంది. రోజులోని పదో మోతాదు పెద్దల పరిమితిని దాటుతుంది.',
    'Google Gemini అదే షెల్ఫ్‌ను స్వతంత్రంగా పరిశీలిస్తుంది, మరియు ప్రతి అంశం నిర్ధారించబడింది, AI మాత్రమే, లేదా గ్రాఫ్ మాత్రమే అని గుర్తించబడుతుంది.',
    'ఇదే ఆధారం: రెండు పెట్టెలూ ఒకే పదార్థానికి దారితీస్తాయి. ఏ మందునైనా మీరే అనుసరించి చూడండి.',
    'పది పూర్తి షెల్ఫ్‌లపై మేము AI ని పరీక్షించాము. గ్రాఫ్ కనుగొన్నవి AI తప్పిస్తుంది, AI కనుగొన్నవి గ్రాఫ్ తప్పిస్తుంది.',
    'ఫార్మసిస్ట్ దగ్గరకు తీసుకెళ్లడానికి ఒకే పేజీ, మరియు ఇది ఆఫ్‌లైన్‌లోనూ పనిచేస్తుంది.',
  ],
};

export const SPOTLIGHT_TOUR_STRINGS: Record<Lang, SpotlightTourStrings> = { en: EN, hi: HI, te: TE };
