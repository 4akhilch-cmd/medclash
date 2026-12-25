// Localized strings for live openFDA formulary lookup, shelf source phrases, and AI fallback (EN, HI, TE).
import type { Lang } from '../i18n';
import type { AnswerSource } from '../types';

export interface FormularyStrings {
  sourcePhrase: Record<AnswerSource, string>;
  addLiveBtn: (name: string) => string;
  addingLive: string;
  mappedLine: (names: string) => string;
  unmappedLine: (names: string) => string;
  aiFallbackOnlyLine: string;
  liveFailedKeepLocal: string;
  retryLookup: string;
  aiFallbackBanner: (brands: string, ingredients: string) => string;
  aiFallbackChip: string;
  aiCheckingUnmapped: (brands: string) => string;
  aiUnavailableUnmapped: (brands: string) => string;
  aiNeedSecondItem: (brand: string, ingredients: string) => string;
  pasteLookupBtn: string;
  pasteLookupNone: string;
  pasteLookupFailed: string;
  liveLabelLink: string;
  infoOnlyFooter: string;
}

const en: FormularyStrings = {
  sourcePhrase: {
    graph: 'From our graph',
    fda: 'From the FDA label',
    ai: 'From the AI',
  },
  addLiveBtn: (name) => `Add ${name} to shelf`,
  addingLive: 'Adding to shelf…',
  mappedLine: (names) => `In our graph (checked by graph rules): ${names}.`,
  unmappedLine: (names) => `Not in our graph (AI will also check): ${names}.`,
  aiFallbackOnlyLine: 'These ingredients are not in our graph yet. Add it to run an AI check from the FDA label.',
  liveFailedKeepLocal: 'Live FDA lookup failed. Your local graph results still work — try again or ask a pharmacist.',
  retryLookup: 'Try FDA lookup again',
  aiFallbackBanner: (brands, ingredients) =>
    `From the FDA label and AI (not in our graph): ${brands} includes ${ingredients}, which is outside our local graph. Information only, not medical advice.`,
  aiFallbackChip: 'From the FDA label and AI — not in our graph',
  aiCheckingUnmapped: (brands) =>
    `${brands} came from the FDA label and is not in our graph. Asking AI to check now…`,
  aiUnavailableUnmapped: (brands) =>
    `${brands} came from the FDA label and is not in our graph. Live AI is unavailable right now — ask a pharmacist. Information only, not medical advice.`,
  aiNeedSecondItem: (brand, ingredients) =>
    `${brand} (${ingredients}) came from the FDA label and is not in our graph. Add another medicine or food to run an AI check, or ask a pharmacist. Information only, not medical advice.`,
  pasteLookupBtn: 'Look up on FDA labels',
  pasteLookupNone: 'No FDA label found for this name.',
  pasteLookupFailed: 'Live FDA lookup failed. Try again or ask a pharmacist.',
  liveLabelLink: 'FDA label (DailyMed)',
  infoOnlyFooter: 'Information only, not medical advice.',
};

const hi: FormularyStrings = {
  sourcePhrase: {
    graph: 'हमारे ग्राफ़ से',
    fda: 'FDA लेबल से',
    ai: 'AI से',
  },
  addLiveBtn: (name) => `${name} को शेल्फ़ में जोड़ें`,
  addingLive: 'शेल्फ़ में जोड़ रहे हैं…',
  mappedLine: (names) => `हमारे ग्राफ़ में मिला (ग्राफ़ नियमों से जाँच): ${names}।`,
  unmappedLine: (names) => `हमारे ग्राफ़ में नहीं (AI भी जाँचेगा): ${names}।`,
  aiFallbackOnlyLine: 'ये घटक अभी हमारे ग्राफ़ में नहीं हैं। FDA लेबल और AI से जाँच के लिए इसे जोड़ें।',
  liveFailedKeepLocal: 'लाइव FDA खोज विफल रही। आपके लोकल ग्राफ़ के नतीजे काम कर रहे हैं — फिर कोशिश करें या फार्मासिस्ट से पूछें।',
  retryLookup: 'FDA खोज फिर करें',
  aiFallbackBanner: (brands, ingredients) =>
    `FDA लेबल और AI से (हमारे ग्राफ़ में नहीं): ${brands} में ${ingredients} है, जो हमारे लोकल ग्राफ़ में नहीं है। सिर्फ़ जानकारी, डॉक्टरी सलाह नहीं।`,
  aiFallbackChip: 'FDA लेबल और AI से — हमारे ग्राफ़ में नहीं',
  aiCheckingUnmapped: (brands) =>
    `${brands} FDA लेबल से जोड़ी गई है और हमारे ग्राफ़ में नहीं है। AI से जाँच चल रही है…`,
  aiUnavailableUnmapped: (brands) =>
    `${brands} FDA लेबल से जोड़ी गई है और हमारे ग्राफ़ में नहीं है। अभी लाइव AI उपलब्ध नहीं है — फार्मासिस्ट से पूछें। सिर्फ़ जानकारी, डॉक्टरी सलाह नहीं।`,
  aiNeedSecondItem: (brand, ingredients) =>
    `${brand} (${ingredients}) FDA लेबल से मिली है और हमारे ग्राफ़ में नहीं है। AI जाँच के लिए एक और दवा या खाना जोड़ें, या फार्मासिस्ट से पूछें। सिर्फ़ जानकारी, डॉक्टरी सलाह नहीं।`,
  pasteLookupBtn: 'FDA लेबल में खोजें',
  pasteLookupNone: 'इस नाम का FDA लेबल नहीं मिला।',
  pasteLookupFailed: 'लाइव FDA खोज विफल रही। फिर कोशिश करें या फार्मासिस्ट से पूछें।',
  liveLabelLink: 'FDA लेबल (DailyMed)',
  infoOnlyFooter: 'सिर्फ़ जानकारी, डॉक्टरी सलाह नहीं।',
};

const te: FormularyStrings = {
  sourcePhrase: {
    graph: 'మా గ్రాఫ్ నుండి',
    fda: 'FDA లేబుల్ నుండి',
    ai: 'AI నుండి',
  },
  addLiveBtn: (name) => `${name} ను షెల్ఫ్‌లో చేర్చండి`,
  addingLive: 'షెల్ఫ్‌లో చేరుస్తున్నాం…',
  mappedLine: (names) => `మా గ్రాఫ్‌లో ఉంది (గ్రాఫ్ నియమాలతో తనిఖీ): ${names}.`,
  unmappedLine: (names) => `మా గ్రాఫ్‌లో లేదు (AI కూడా తనిఖీ చేస్తుంది): ${names}.`,
  aiFallbackOnlyLine: 'ఈ పదార్థాలు ఇంకా మా గ్రాఫ్‌లో లేవు. FDA లేబుల్ మరియు AI తో తనిఖీ చేయడానికి దీన్ని చేర్చండి.',
  liveFailedKeepLocal: 'లైవ్ FDA శోధన విఫలమైంది. మీ లోకల్ గ్రాఫ్ ఫలితాలు పనిచేస్తున్నాయి — మళ్లీ ప్రయత్నించండి లేదా ఫార్మసిస్ట్‌ను అడగండి.',
  retryLookup: 'FDA శోధన మళ్లీ చేయండి',
  aiFallbackBanner: (brands, ingredients) =>
    `FDA లేబుల్ మరియు AI నుండి (మా గ్రాఫ్‌లో లేదు): ${brands} లో ${ingredients} ఉంది, ఇది మా లోకల్ గ్రాఫ్‌లో లేదు. సమాచారం మాత్రమే, వైద్య సలహా కాదు.`,
  aiFallbackChip: 'FDA లేబుల్ మరియు AI నుండి — మా గ్రాఫ్‌లో లేదు',
  aiCheckingUnmapped: (brands) =>
    `${brands} FDA లేబుల్ నుండి వచ్చింది మరియు మా గ్రాఫ్‌లో లేదు. ఇప్పుడు AI తో తనిఖీ చేస్తున్నాం…`,
  aiUnavailableUnmapped: (brands) =>
    `${brands} FDA లేబుల్ నుండి వచ్చింది మరియు మా గ్రాఫ్‌లో లేదు. ప్రస్తుతం లైవ్ AI అందుబాటులో లేదు — ఫార్మసిస్ట్‌ను అడగండి. సమాచారం మాత్రమే, వైద్య సలహా కాదు.`,
  aiNeedSecondItem: (brand, ingredients) =>
    `${brand} (${ingredients}) FDA లేబుల్ నుండి వచ్చింది మరియు మా గ్రాఫ్‌లో లేదు. AI తనిఖీ కోసం మరో మందు లేదా ఆహారం చేర్చండి, లేదా ఫార్మసిస్ట్‌ను అడగండి. సమాచారం మాత్రమే, వైద్య సలహా కాదు.`,
  pasteLookupBtn: 'FDA లేబుల్స్‌లో వెతకండి',
  pasteLookupNone: 'ఈ పేరుతో FDA లేబుల్ దొరకలేదు.',
  pasteLookupFailed: 'లైవ్ FDA శోధన విఫలమైంది. మళ్లీ ప్రయత్నించండి లేదా ఫార్మసిస్ట్‌ను అడగండి.',
  liveLabelLink: 'FDA లేబుల్ (DailyMed)',
  infoOnlyFooter: 'సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
};

export const FORMULARY_STRINGS: Record<Lang, FormularyStrings> = { en, hi, te };
