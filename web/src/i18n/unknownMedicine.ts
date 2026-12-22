// Strings for a medicine name that is not in our data (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface UnknownMedicineStrings {
  title: (name: string) => string;
  body: string;
  lookUp: string;
  privacy: string;
  looking: string;
  none: string;
  failed: string;
  contains: (name: string, ingredients: string) => string;
  shared: (ingredient: string, brand: string) => string;
  noShared: string;
  readLabel: string;
}

export const UNKNOWN_MEDICINE_STRINGS: Record<Lang, UnknownMedicineStrings> = {
  en: {
    title: (name) => `"${name}" is not in our data`,
    body: 'We cannot check it. Check the spelling, or ask a pharmacist about it.',
    lookUp: 'Look it up on FDA labels',
    privacy: 'Sends only this name to the US FDA.',
    looking: 'Looking it up…',
    none: 'No FDA label found for this name. Ask a pharmacist.',
    failed: 'Could not reach the FDA. Check your connection and try again.',
    contains: (name, ingredients) => `${name} contains: ${ingredients}.`,
    shared: (ingredient, brand) => `Same ingredient as ${brand} in this cabinet: ${ingredient}. Ask a pharmacist before taking both.`,
    noShared: 'We found no ingredient in common with this cabinet. Other clashes were not checked, so ask a pharmacist.',
    readLabel: 'Read the FDA label',
  },
  hi: {
    title: (name) => `"${name}" हमारे डेटा में नहीं है`,
    body: 'हम इसकी जाँच नहीं कर सकते। नाम की वर्तनी देखें या फार्मासिस्ट से पूछें।',
    lookUp: 'FDA लेबल में खोजें',
    privacy: 'सिर्फ़ यह नाम अमेरिकी FDA को भेजा जाता है।',
    looking: 'खोज रहे हैं…',
    none: 'इस नाम का FDA लेबल नहीं मिला। फार्मासिस्ट से पूछें।',
    failed: 'FDA से संपर्क नहीं हो पाया। इंटरनेट देखें और फिर कोशिश करें।',
    contains: (name, ingredients) => `${name} में है: ${ingredients}।`,
    shared: (ingredient, brand) => `इस सूची की ${brand} में भी यही घटक है: ${ingredient}। दोनों लेने से पहले फार्मासिस्ट से पूछें।`,
    noShared: 'इस सूची से कोई एक जैसा घटक नहीं मिला। बाकी टकराव नहीं जाँचे गए, इसलिए फार्मासिस्ट से पूछें।',
    readLabel: 'FDA लेबल पढ़ें',
  },
  te: {
    title: (name) => `"${name}" మా డేటాలో లేదు`,
    body: 'దీన్ని మేము తనిఖీ చేయలేం. స్పెల్లింగ్ చూడండి లేదా ఫార్మసిస్ట్‌ను అడగండి.',
    lookUp: 'FDA లేబుల్స్‌లో వెతకండి',
    privacy: 'ఈ పేరు మాత్రమే అమెరికా FDAకి పంపబడుతుంది.',
    looking: 'వెతుకుతున్నాం…',
    none: 'ఈ పేరుతో FDA లేబుల్ దొరకలేదు. ఫార్మసిస్ట్‌ను అడగండి.',
    failed: 'FDAని చేరుకోలేకపోయాం. ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.',
    contains: (name, ingredients) => `${name}లో ఉన్నవి: ${ingredients}.`,
    shared: (ingredient, brand) => `ఈ జాబితాలోని ${brand}లో కూడా ఇదే పదార్థం ఉంది: ${ingredient}. రెండూ తీసుకునే ముందు ఫార్మసిస్ట్‌ను అడగండి.`,
    noShared: 'ఈ జాబితాతో ఒకే పదార్థం ఏదీ కనిపించలేదు. మిగతా ఘర్షణలు తనిఖీ చేయలేదు, కాబట్టి ఫార్మసిస్ట్‌ను అడగండి.',
    readLabel: 'FDA లేబుల్ చదవండి',
  },
};
