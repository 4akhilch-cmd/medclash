// Strings for reading a pasted note with AI (English, Hindi, Telugu).
import type { NoteStatus } from '../../api/_lib/note';
import type { Lang } from '../i18n';

type NotTaking = Exclude<NoteStatus, 'take' | 'unsure'>;

export interface NoteAiStrings {
  title: string;
  label: string;
  tryChip: string;
  promoTitle: string;
  promoSub: string;
  useSample: string;
  read: string;
  reading: string;
  deviceOnly: string;
  consent: string;
  found: (n: number) => string;
  compare: string;
  perDay: (n: number) => string;
  notAdded: string;
  reason: Record<NotTaking, string>;
  rejected: (n: number) => string;
  freshStart: string;
  nothing: string;
  failed: string;
  source: (model: string) => string;
  recorded: (model: string, date: string) => string;
  unpicked: (names: string) => string;
}

const en: NoteAiStrings = {
  title: 'Paste a hospital note or a message',
  label: 'Any text that names medicines: discharge paper, pharmacy list, family message',
  tryChip: 'Try a hospital note',
  promoTitle: 'Paste a hospital discharge note',
  promoSub: 'Every line quote-checked against the note',
  useSample: 'Use an example note',
  read: 'AI reads the note',
  reading: 'AI is reading the note…',
  deviceOnly: 'Private: simple list, on this device',
  consent: 'AI reading sends this text to Google Gemini. Labelled names, birth dates, phone numbers and emails are taken out first. Please remove anything else private.',
  found: (n) => (n === 1 ? 'AI found 1 medicine to take' : `AI found ${n} medicines to take`),
  compare: 'Compare with the note before adding. AI can misread.',
  perDay: (n) => `${n} a day`,
  notAdded: 'Named in the note, but not added',
  reason: { stopped: 'stopped', avoid: 'told not to use', allergy: 'allergy', hospital_only: 'only in hospital' },
  rejected: (n) => (n === 1 ? '1 AI answer was thrown away: its words are not in the note.' : `${n} AI answers were thrown away: their words are not in the note.`),
  freshStart: 'These replace the sample cabinet.',
  nothing: 'No medicine to take was found in this text. Nothing was checked.',
  failed: 'AI reading is not available right now. Put one medicine on each line and use the private check.',
  source: (model) => `Read by ${model}. Clashes are checked by the medicine graph.`,
  recorded: (model, date) => `Recorded answer from ${model}, ${date}. The live AI was not available. Clashes are checked by the medicine graph.`,
  unpicked: (names) => `Not picked, so not checked: ${names}`,
};

const hi: NoteAiStrings = {
  title: 'अस्पताल का पर्चा या संदेश पेस्ट करें',
  label: 'कोई भी लिखाई जिसमें दवाओं के नाम हों: डिस्चार्ज पेपर, दवा की सूची, घर का संदेश',
  tryChip: 'अस्पताल का नमूना पर्चा देखें',
  promoTitle: 'अस्पताल का डिस्चार्ज पर्चा पेस्ट करें',
  promoSub: 'हर पंक्ति मूल पर्चे से शब्दशः जाँची जाती है',
  useSample: 'नमूना पर्चा डालें',
  read: 'AI पर्चा पढ़े',
  reading: 'AI पर्चा पढ़ रहा है…',
  deviceOnly: 'निजी: सीधी सूची, इसी डिवाइस पर',
  consent: 'AI से पढ़ाने पर यह लिखाई Google Gemini को जाती है। लेबल वाले नाम, जन्मतिथि और फ़ोन नंबर पहले हटा दिए जाते हैं। बाकी निजी बातें आप हटा दें।',
  found: (n) => (n === 1 ? 'AI को लेने वाली 1 दवा मिली' : `AI को लेने वाली ${n} दवाएँ मिलीं`),
  compare: 'जोड़ने से पहले पर्चे से मिलाएँ। AI से गलती हो सकती है।',
  perDay: (n) => `दिन में ${n}`,
  notAdded: 'पर्चे में नाम है, पर जोड़ी नहीं गई',
  reason: { stopped: 'बंद', avoid: 'लेने से मना किया', allergy: 'एलर्जी', hospital_only: 'सिर्फ़ अस्पताल में' },
  rejected: (n) => `AI के ${n} जवाब हटाए गए: उनके शब्द पर्चे में नहीं हैं।`,
  freshStart: 'ये नमूना सूची की जगह ले लेंगी।',
  nothing: 'इस लिखाई में लेने वाली कोई दवा नहीं मिली। कुछ भी जाँचा नहीं गया।',
  failed: 'AI अभी उपलब्ध नहीं है। हर पंक्ति में एक दवा लिखें और निजी जाँच चलाएँ।',
  source: (model) => `${model} ने पढ़ा। टकराव की जाँच दवा-ग्राफ़ करता है।`,
  recorded: (model, date) => `${model} का रिकॉर्ड किया हुआ जवाब, ${date}। लाइव AI उपलब्ध नहीं था।`,
  unpicked: (names) => `चुनी नहीं गई, इसलिए जाँच नहीं होगी: ${names}`,
};

const te: NoteAiStrings = {
  title: 'ఆసుపత్రి చీటీ లేదా మెసేజ్ పేస్ట్ చేయండి',
  label: 'మందుల పేర్లు ఉన్న ఏ రాతైనా: డిశ్చార్జ్ పేపర్, మందుల జాబితా, ఇంటి మెసేజ్',
  tryChip: 'నమూనా ఆసుపత్రి చీటీ చూడండి',
  promoTitle: 'ఆసుపత్రి డిశ్చార్జ్ చీటీ పేస్ట్ చేయండి',
  promoSub: 'ప్రతి లైన్ అసలు చీటీతో సరిపోల్చి తనిఖీ చేస్తాం',
  useSample: 'నమూనా చీటీ వాడండి',
  read: 'AI చీటీ చదువుతుంది',
  reading: 'AI చీటీ చదువుతోంది…',
  deviceOnly: 'ప్రైవేట్: సాధారణ జాబితా, ఈ పరికరంలోనే',
  consent: 'AI చదవడానికి ఈ రాత Google Gemini కు వెళ్తుంది. లేబుల్ ఉన్న పేర్లు, పుట్టిన తేదీలు, ఫోన్ నంబర్లు ముందే తీసేస్తాం. మిగతా ప్రైవేట్ వివరాలు మీరు తీసేయండి.',
  found: (n) => (n === 1 ? 'వేసుకోవాల్సిన 1 మందు AI కు దొరికింది' : `వేసుకోవాల్సిన ${n} మందులు AI కు దొరికాయి`),
  compare: 'జోడించే ముందు చీటీతో సరిచూడండి. AI తప్పు చదవవచ్చు.',
  perDay: (n) => `రోజుకు ${n}`,
  notAdded: 'చీటీలో ఉన్నాయి, కానీ జోడించలేదు',
  reason: { stopped: 'ఆపేశారు', avoid: 'వాడవద్దన్నారు', allergy: 'అలర్జీ', hospital_only: 'ఆసుపత్రిలో మాత్రమే' },
  rejected: (n) => `AI ఇచ్చిన ${n} జవాబులు తీసేశాం: వాటి మాటలు చీటీలో లేవు.`,
  freshStart: 'ఇవి నమూనా జాబితా స్థానంలో వస్తాయి.',
  nothing: 'ఈ రాతలో వేసుకోవాల్సిన మందు దొరకలేదు. ఏదీ తనిఖీ కాలేదు.',
  failed: 'AI ఇప్పుడు అందుబాటులో లేదు. ఒక్కో లైన్‌లో ఒక మందు రాసి ప్రైవేట్ తనిఖీ వాడండి.',
  source: (model) => `${model} చదివింది. ఘర్షణలను మందుల గ్రాఫ్ తనిఖీ చేస్తుంది.`,
  recorded: (model, date) => `${model} నుంచి రికార్డ్ చేసిన సమాధానం, ${date}. లైవ్ AI అందుబాటులో లేదు.`,
  unpicked: (names) => `ఎంచుకోలేదు, కాబట్టి తనిఖీ కాదు: ${names}`,
};

export const NOTE_AI_STRINGS: Record<Lang, NoteAiStrings> = { en, hi, te };
