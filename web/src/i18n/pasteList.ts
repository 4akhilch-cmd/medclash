// Short plain-language strings for "Paste a list" (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface PasteListStrings {
  triggerLabel: string;
  heading: string;
  privacyNote: string;
  textareaLabel: string;
  placeholderIn: string;
  placeholderUs: string;
  checkBtn: string;
  checking: string;
  clearBtn: string;
  badgeMatched: string;
  badgeConfirm: string;
  badgeNotFound: string;
  confirmHint: string;
  notFoundHint: string;
  alreadyInCabinet: string;
  pickOtherBtn: string;
  hideSearchBtn: string;
  confirmRule: string;
  addBtn: (count: number) => string;
  addedBanner: (count: number) => string;
  uncheckedReminder: (names: string) => string;
}

const en: PasteListStrings = {
  triggerLabel: 'Paste a list',
  heading: 'Paste medicines from a note or message',
  privacyNote: 'Checked on this device. Nothing leaves your phone or computer.',
  textareaLabel: 'One medicine per line, or separated by commas',
  placeholderIn: 'Dolo 650\nSinarest, Pan 40\nEcosprin 75',
  placeholderUs: 'Tylenol Extra Strength\nNyQuil Severe Cold & Flu, Advil 200',
  checkBtn: 'Check list',
  checking: 'Checking on this device…',
  clearBtn: 'Clear',
  badgeMatched: 'Matched',
  badgeConfirm: 'Please confirm',
  badgeNotFound: 'Not found',
  confirmHint: 'Pick the exact medicine, or leave unselected:',
  notFoundHint: 'Not checked — ask a pharmacist.',
  alreadyInCabinet: 'Already in cabinet',
  pickOtherBtn: 'Search manually',
  hideSearchBtn: 'Hide search',
  confirmRule: 'Nothing is added until you press Add below.',
  addBtn: (n) => (n === 1 ? 'Add 1 medicine' : `Add ${n} medicines`),
  addedBanner: (n) => (n === 1 ? 'Added 1 medicine to your cabinet.' : `Added ${n} medicines to your cabinet.`),
  uncheckedReminder: (names) => `Not checked — ask a pharmacist about: ${names}`,
};

const hi: PasteListStrings = {
  triggerLabel: 'सूची पेस्ट करें',
  heading: 'पर्चे या संदेश से दवाओं की सूची पेस्ट करें',
  privacyNote: 'यह जाँच इसी डिवाइस पर होती है। कुछ भी बाहर नहीं भेजा जाता।',
  textareaLabel: 'हर पंक्ति में एक दवा, या कॉमा से अलग लिखें',
  placeholderIn: 'Dolo 650\nSinarest, Pan 40\nEcosprin 75',
  placeholderUs: 'Tylenol Extra Strength\nNyQuil Severe Cold & Flu, Advil 200',
  checkBtn: 'सूची जाँचें',
  checking: 'डिवाइस पर जाँच हो रही है…',
  clearBtn: 'साफ़ करें',
  badgeMatched: 'मिल गया',
  badgeConfirm: 'कृपया पुष्टि करें',
  badgeNotFound: 'नहीं मिला',
  confirmHint: 'सही दवा चुनें, या बिना चुने छोड़ दें:',
  notFoundHint: 'जाँच नहीं हुई — फार्मासिस्ट से पूछें।',
  alreadyInCabinet: 'पहले से सूची में है',
  pickOtherBtn: 'खोजकर चुनें',
  hideSearchBtn: 'खोज छिपाएँ',
  confirmRule: 'नीचे जोड़ें दबाने तक कोई दवा नहीं जोड़ी जाएगी।',
  addBtn: (n) => (n === 1 ? '1 दवा जोड़ें' : `${n} दवाएँ जोड़ें`),
  addedBanner: (n) => (n === 1 ? '1 दवा आपकी सूची में जोड़ी गई।' : `${n} दवाएँ आपकी सूची में जोड़ी गईं।`),
  uncheckedReminder: (names) => `जाँच नहीं हुई — इनके बारे में फार्मासिस्ट से पूछें: ${names}`,
};

const te: PasteListStrings = {
  triggerLabel: 'జాబితా పేస్ట్ చేయండి',
  heading: 'చీటీ లేదా మెసేజ్ నుండి మందుల జాబితా పేస్ట్ చేయండి',
  privacyNote: 'ఈ పరికరంలోనే తనిఖీ జరుగుతుంది. ఏదీ బయటకు వెళ్ళదు.',
  textareaLabel: 'ఒక్కో లైన్‌లో ఒక మందు, లేదా కామాతో విడదీసి రాయండి',
  placeholderIn: 'Dolo 650\nSinarest, Pan 40\nEcosprin 75',
  placeholderUs: 'Tylenol Extra Strength\nNyQuil Severe Cold & Flu, Advil 200',
  checkBtn: 'జాబితా తనిఖీ చేయండి',
  checking: 'ఈ పరికరంలో తనిఖీ జరుగుతోంది…',
  clearBtn: 'క్లియర్',
  badgeMatched: 'సరిపోయింది',
  badgeConfirm: 'దయచేసి నిర్ధారించండి',
  badgeNotFound: 'కనబడలేదు',
  confirmHint: 'సరైన మందును ఎంచుకోండి, లేదా వదిలేయండి:',
  notFoundHint: 'తనిఖీ కాలేదు — ఫార్మసిస్ట్‌ను అడగండి.',
  alreadyInCabinet: 'ఇప్పటికే జాబితాలో ఉంది',
  pickOtherBtn: 'వెతికి ఎంచుకోండి',
  hideSearchBtn: 'శోధన దాచండి',
  confirmRule: 'కింద జోడించండి నొక్కే వరకు ఏదీ జోడించబడదు.',
  addBtn: (n) => (n === 1 ? '1 మందు జోడించండి' : `${n} మందులు జోడించండి`),
  addedBanner: (n) => (n === 1 ? '1 మందు మీ జాబితాలో జోడించబడింది.' : `${n} మందులు మీ జాబితాలో జోడించబడ్డాయి.`),
  uncheckedReminder: (names) => `తనిఖీ కాలేదు — వీటి గురించి ఫార్మసిస్ట్‌ను అడగండి: ${names}`,
};

export const PASTE_LIST_STRINGS: Record<Lang, PasteListStrings> = { en, hi, te };
