// Strings for the benchmark comparison panel (flat table, Gemini alone, graph, both together).
import type { Lang } from '../i18n';

export interface AiCompareStrings {
  title: string;
  close: string;
  intro: (total: number, models: string) => string;
  flat: string;
  ai: string;
  graph: string;
  both: string;
  falseAlarms: (n: number) => string;
  blind: (ai: string, graph: string) => string;
  casesLabel: string;
  aiAnswer: string;
  expected: string;
  matched: string;
  notMatched: string;
  clashFound: string;
  noClash: string;
  noAnswer: string;
  tryCase: string;
  method: string;
}

const en: AiCompareStrings = {
  title: 'How the checkers compare',
  close: 'Close comparison',
  intro: (n, m) => `The same ${n} household cabinets, brand names only. Gemini (${m}) answered without the graph; its answers are recorded word for word.`,
  flat: 'Flat drug-pair table',
  ai: 'Gemini alone',
  graph: 'MedClash graph',
  both: 'AI + graph together',
  falseAlarms: (n) => `false alarms: ${n}`,
  blind: (ai, graph) => `Blind set, written after the build: Gemini alone ${ai}, MedClash graph ${graph}. We publish both.`,
  casesLabel: 'Sample benchmark cases',
  aiAnswer: 'Gemini alone:',
  expected: 'Expected:',
  matched: 'Matches the expected answer',
  notMatched: 'Differs from the expected answer',
  clashFound: 'clash found',
  noClash: 'no clash found',
  noAnswer: 'no answer',
  tryCase: 'Run MedClash on this cabinet',
  method: 'Method, prompt and all answers',
};

const hi: AiCompareStrings = {
  title: 'जाँच के तरीक़ों की तुलना',
  close: 'तुलना बंद करें',
  intro: (n, m) => `वही ${n} घरेलू दवा-सूचियाँ, सिर्फ़ ब्रांड नाम। Gemini (${m}) ने ग्राफ़ के बिना जवाब दिया; जवाब शब्दशः रिकॉर्ड किए गए हैं।`,
  flat: 'सपाट जोड़ी-तालिका',
  ai: 'सिर्फ़ Gemini',
  graph: 'MedClash ग्राफ़',
  both: 'AI + ग्राफ़ साथ में',
  falseAlarms: (n) => `झूठे अलार्म: ${n}`,
  blind: (ai, graph) => `ब्लाइंड सेट, जो ऐप बनने के बाद लिखा गया: सिर्फ़ Gemini ${ai}, MedClash ग्राफ़ ${graph}। हम दोनों प्रकाशित करते हैं।`,
  casesLabel: 'बेंचमार्क के कुछ मामले',
  aiAnswer: 'सिर्फ़ Gemini:',
  expected: 'अपेक्षित:',
  matched: 'अपेक्षित जवाब से मेल खाता है',
  notMatched: 'अपेक्षित जवाब से अलग है',
  clashFound: 'टकराव मिला',
  noClash: 'कोई टकराव नहीं मिला',
  noAnswer: 'कोई जवाब नहीं',
  tryCase: 'इस सूची पर MedClash चलाएँ',
  method: 'तरीक़ा, प्रॉम्प्ट और सभी जवाब',
};

const te: AiCompareStrings = {
  title: 'తనిఖీ పద్ధతుల పోలిక',
  close: 'పోలిక మూసివేయండి',
  intro: (n, m) => `అవే ${n} ఇంటి మందుల జాబితాలు, బ్రాండ్ పేర్లు మాత్రమే. Gemini (${m}) గ్రాఫ్ లేకుండా సమాధానమిచ్చింది; సమాధానాలు యథాతథంగా రికార్డు చేశాం.`,
  flat: 'ఫ్లాట్ జత పట్టిక',
  ai: 'Gemini మాత్రమే',
  graph: 'MedClash గ్రాఫ్',
  both: 'AI + గ్రాఫ్ కలిపి',
  falseAlarms: (n) => `తప్పుడు హెచ్చరికలు: ${n}`,
  blind: (ai, graph) => `యాప్ తయారైన తర్వాత రాసిన బ్లైండ్ సెట్: Gemini మాత్రమే ${ai}, MedClash గ్రాఫ్ ${graph}. రెండూ ప్రచురిస్తాం.`,
  casesLabel: 'బెంచ్‌మార్క్ నమూనా కేసులు',
  aiAnswer: 'Gemini మాత్రమే:',
  expected: 'ఆశించినది:',
  matched: 'ఆశించిన సమాధానంతో సరిపోయింది',
  notMatched: 'ఆశించిన సమాధానానికి భిన్నంగా ఉంది',
  clashFound: 'క్లాష్ దొరికింది',
  noClash: 'క్లాష్ దొరకలేదు',
  noAnswer: 'సమాధానం లేదు',
  tryCase: 'ఈ జాబితాపై MedClash నడపండి',
  method: 'పద్ధతి, ప్రాంప్ట్, అన్ని సమాధానాలు',
};

export const AI_COMPARE_STRINGS: Record<Lang, AiCompareStrings> = { en, hi, te };
