// Strings for reading a photo with AI (English, Hindi, Telugu).
import type { Lang } from '../i18n';

export interface PhotoAiStrings {
  modeLabel: string;
  modeAi: string;
  modeAiHint: string;
  modeDevice: string;
  modeDeviceHint: string;
  consent: string;
  reading: string;
  found: (n: number) => string;
  compare: string;
  unreadable: (n: number) => string;
  nothing: string;
  failed: string;
  tryDevice: string;
  source: (model: string) => string;
}

const en: PhotoAiStrings = {
  modeLabel: 'How should we read the photo?',
  modeAi: 'AI reads it',
  modeAiHint: 'Many packs in one photo, or a written list',
  modeDevice: 'Private, on this device',
  modeDeviceHint: 'One pack at a time, works offline',
  consent: 'Your photo goes to Google Gemini to be read. We do not keep it. Cover any name or address first.',
  reading: 'AI is copying the names…',
  found: (n) => (n === 1 ? 'AI copied 1 name' : `AI copied ${n} names`),
  compare: 'Compare each name and strength with the pack. AI can misread.',
  unreadable: (n) => (n === 1 ? '1 more pack could not be read. It is not checked.' : `${n} more packs could not be read. They are not checked.`),
  nothing: 'No medicine name could be read. Try closer, with less glare, or type the name.',
  failed: 'AI reading is not available right now. Use the private reader or type the names.',
  tryDevice: 'Try private reader on this photo',
  source: (model) => `Names copied by ${model}. Clashes are checked by the medicine graph.`,
};

const hi: PhotoAiStrings = {
  modeLabel: 'फ़ोटो कैसे पढ़ें?',
  modeAi: 'AI पढ़े',
  modeAiHint: 'एक फ़ोटो में कई दवाएँ, या लिखी हुई सूची',
  modeDevice: 'निजी, इसी डिवाइस पर',
  modeDeviceHint: 'एक बार में एक दवा, बिना इंटरनेट भी',
  consent: 'पढ़ने के लिए आपकी फ़ोटो Google Gemini को भेजी जाएगी। हम इसे नहीं रखते। पहले नाम या पता ढक दें।',
  reading: 'AI नाम पढ़ रहा है…',
  found: (n) => `AI ने ${n} नाम पढ़े`,
  compare: 'हर नाम और मात्रा को पैक से मिलाएँ। AI से पढ़ने में गलती हो सकती है।',
  unreadable: (n) => `${n} और पैक पढ़े नहीं जा सके। उनकी जाँच नहीं हुई।`,
  nothing: 'दवा का कोई नाम पढ़ा नहीं जा सका। पास से, कम चमक में फ़ोटो लें, या नाम लिखें।',
  failed: 'AI अभी उपलब्ध नहीं है। निजी तरीका चुनें या नाम लिखें।',
  tryDevice: 'इस फ़ोटो को निजी तरीके से पढ़ें',
  source: (model) => `नाम ${model} ने पढ़े। टकराव की जाँच दवा ग्राफ़ करता है।`,
};

const te: PhotoAiStrings = {
  modeLabel: 'ఫోటోను ఎలా చదవాలి?',
  modeAi: 'AI చదువుతుంది',
  modeAiHint: 'ఒకే ఫోటోలో చాలా మందులు, లేదా రాసిన జాబితా',
  modeDevice: 'ప్రైవేట్, ఈ పరికరంలోనే',
  modeDeviceHint: 'ఒక్కసారి ఒక మందు, ఇంటర్నెట్ లేకుండా కూడా',
  consent: 'చదవడానికి మీ ఫోటో Google Geminiకి వెళ్తుంది. మేము దాన్ని ఉంచుకోము. ముందుగా పేరు లేదా చిరునామా కప్పండి.',
  reading: 'AI పేర్లను చదువుతోంది…',
  found: (n) => `AI ${n} పేర్లు చదివింది`,
  compare: 'ప్రతి పేరు, మోతాదును ప్యాక్‌తో పోల్చండి. AI తప్పుగా చదవవచ్చు.',
  unreadable: (n) => `మరో ${n} ప్యాక్‌లు చదవలేకపోయాం. వాటిని తనిఖీ చేయలేదు.`,
  nothing: 'మందు పేరు చదవలేకపోయాం. దగ్గరగా, తక్కువ మెరుపుతో ఫోటో తీయండి, లేదా పేరు టైప్ చేయండి.',
  failed: 'AI ఇప్పుడు అందుబాటులో లేదు. ప్రైవేట్ పద్ధతి వాడండి లేదా పేర్లు టైప్ చేయండి.',
  tryDevice: 'ఈ ఫోటోను ప్రైవేట్ పద్ధతిలో చదవండి',
  source: (model) => `పేర్లను ${model} చదివింది. ఘర్షణలను మందుల గ్రాఫ్ తనిఖీ చేస్తుంది.`,
};

export const PHOTO_AI_STRINGS: Record<Lang, PhotoAiStrings> = { en, hi, te };
