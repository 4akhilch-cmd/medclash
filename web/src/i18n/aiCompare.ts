// Strings for the benchmark comparison panel (blind set first, own build set second; EN / HI / TE).
import type { Lang } from '../i18n';
import type { BlindCaseKind } from '../llmBaseline';

export interface AiCompareStrings {
  title: string;
  close: string;
  blindHeading: (total: number) => string;
  blindIntro: (total: number, models: string) => string;
  blindControlsNote: (falseAlarms: number, controls: number) => string;
  whyPairTitle: string;
  whyPairBody: string;
  liveTitle: string;
  liveBody: string;
  ownHeading: (total: number) => string;
  ownNote: string;
  ai: string;
  graph: string;
  both: string;
  falseAlarms: (n: number, controls?: number) => string;
  casesHeading: string;
  casesLabel: string;
  caseKindLabels: Record<BlindCaseKind, string>;
  aiAnswer: string;
  graphAnswer: string;
  notInGraph: string;
  notInGraphHint: string;
  expected: string;
  clashFound: string;
  noClash: string;
  noAnswer: string;
  tryCase: string;
  method: string;
}

const en: AiCompareStrings = {
  title: 'Blind test results: AI alone, graph alone, and both together',
  close: 'Close comparison',
  blindHeading: (n) => `Blind test (${n} new cases, written after the build)`,
  blindIntro: (n, m) =>
    `${n} Indian and US cabinets not seen while building. Gemini (${m}) answered from brand names alone; every score below comes straight from the recorded run.`,
  blindControlsNote: (fa, ctrl) => `False alarms: ${fa} of ${ctrl} clean controls across all three.`,
  whyPairTitle: 'Why the graph alone scores lower, and why the pair is better',
  whyPairBody:
    'The graph alone scores lower than the AI because the blind set has brands not yet in our graph. Pairing them is better: the AI proposes clashes for unlisted brands, while the graph proves what it knows with clickable paths and real daily totals — and tells you plainly what it could not check.',
  liveTitle: 'The AI in this app, on the same cases',
  liveBody:
    'The AI in this app is a newer model with our own prompt. On the same 40 cases, one run on 25 December 2026, it got 39 right. Its one mistake was a false alarm about two blood pressure medicines that are commonly used together. The graph finds no clash there, so the app marks it “AI only”.',
  ownHeading: (n) => `Our own set (${n} cases, used while building)`,
  ownNote: 'Used while building the app, so the graph already knew these brands. Shown separately for transparency.',
  ai: 'Gemini alone',
  graph: 'Graph alone',
  both: 'AI + graph together',
  falseAlarms: (n, ctrl) => (ctrl !== undefined ? `false alarms: ${n} of ${ctrl} clean controls` : `false alarms: ${n}`),
  casesHeading: 'Three cases from the blind test',
  casesLabel: 'Blind test examples',
  caseKindLabels: {
    ai_only: 'AI caught, graph missed',
    both: 'Both caught',
    ai_wrong: 'Plain AI wrong',
  },
  aiAnswer: 'Gemini alone:',
  graphAnswer: 'MedClash graph:',
  notInGraph: 'could not check (brand not in graph yet)',
  notInGraphHint: 'One of these brands is not in our graph yet, so MedClash cannot check it locally — this is where the AI second opinion helps.',
  expected: 'Expected:',
  clashFound: 'clash found',
  noClash: 'no clash found',
  noAnswer: 'no answer',
  tryCase: 'Run MedClash on this cabinet',
  method: 'Method, prompt and all recorded answers',
};

const hi: AiCompareStrings = {
  title: 'ब्लाइंड टेस्ट नतीजे: सिर्फ़ AI, सिर्फ़ ग्राफ़, और दोनों साथ में',
  close: 'तुलना बंद करें',
  blindHeading: (n) => `ब्लाइंड टेस्ट (${n} नए मामले, ऐप बनने के बाद लिखे गए)`,
  blindIntro: (n, m) =>
    `भारत और अमेरिका की ${n} नई दवा-सूचियाँ जो बनाते समय नहीं देखी गईं। Gemini (${m}) ने सिर्फ़ ब्रांड नाम से जवाब दिया; नीचे हर अंक रिकॉर्ड किए गए रन से है।`,
  blindControlsNote: (fa, ctrl) => `ग़लत चेतावनियाँ: तीनों में ${ctrl} साफ़ जाँच मामलों में से ${fa}।`,
  whyPairTitle: 'सिर्फ़ ग्राफ़ का स्कोर कम क्यों है, और दोनों साथ क्यों बेहतर हैं',
  whyPairBody:
    'सिर्फ़ ग्राफ़ का स्कोर AI से कम है क्योंकि ब्लाइंड सेट में ऐसे ब्रांड हैं जो अभी हमारे ग्राफ़ में नहीं हैं। दोनों साथ बेहतर हैं: AI अनलिस्टेड ब्रांड का अंदाज़ा देता है, जबकि ग्राफ़ असली पाथ और रोज़ की कुल मात्रा से सबूत दिखाता है — और साफ़ बताता है कि वह क्या नहीं जाँच पाया।',
  liveTitle: 'इस ऐप का AI, उन्हीं मामलों पर',
  liveBody:
    'इस ऐप का AI एक नया मॉडल है, हमारे अपने निर्देश के साथ। उन्हीं 40 मामलों पर, 25 दिसंबर 2026 को एक बार चलाने पर, 39 सही रहे। उसकी एक ग़लती झूठी चेतावनी थी: दो ब्लड प्रेशर दवाएँ जो आम तौर पर साथ दी जाती हैं। ग्राफ़ को वहाँ कोई टकराव नहीं मिलता, इसलिए ऐप उसे “सिर्फ़ AI” बताता है।',
  ownHeading: (n) => `हमारा अपना सेट (${n} मामले, बनाते समय इस्तेमाल हुआ)`,
  ownNote: 'यह ऐप बनाते समय इस्तेमाल किया गया था, इसलिए ग्राफ़ इन ब्रांड को पहले से जानता था। पारदर्शिता के लिए अलग दिखाया गया है।',
  ai: 'सिर्फ़ Gemini',
  graph: 'सिर्फ़ ग्राफ़',
  both: 'AI + ग्राफ़ साथ में',
  falseAlarms: (n, ctrl) => (ctrl !== undefined ? `ग़लत चेतावनियाँ: ${ctrl} साफ़ मामलों में ${n}` : `ग़लत चेतावनियाँ: ${n}`),
  casesHeading: 'ब्लाइंड टेस्ट के तीन मामले',
  casesLabel: 'ब्लाइंड टेस्ट के उदाहरण',
  caseKindLabels: {
    ai_only: 'AI ने पकड़ा, ग्राफ़ से छूटा',
    both: 'दोनों ने पकड़ा',
    ai_wrong: 'सादा AI ग़लत था',
  },
  aiAnswer: 'सिर्फ़ Gemini:',
  graphAnswer: 'MedClash ग्राफ़:',
  notInGraph: 'जाँच नहीं हो सकी (ब्रांड अभी ग्राफ़ में नहीं)',
  notInGraphHint: 'इनमें से एक ब्रांड अभी हमारे ग्राफ़ में नहीं है, इसलिए ग्राफ़ इसे लोकल नहीं जाँच सकता — यहीं AI दूसरी राय मदद करती है।',
  expected: 'सही जवाब:',
  clashFound: 'टकराव मिला',
  noClash: 'कोई टकराव नहीं मिला',
  noAnswer: 'कोई जवाब नहीं',
  tryCase: 'इस सूची पर MedClash चलाएँ',
  method: 'तरीक़ा, प्रॉम्प्ट और सभी रिकॉर्ड जवाब',
};

const te: AiCompareStrings = {
  title: 'బ్లైండ్ టెస్ట్ ఫలితాలు: AI మాత్రమే, గ్రాఫ్ మాత్రమే, రెండూ కలిపి',
  close: 'పోలిక మూసివేయండి',
  blindHeading: (n) => `బ్లైండ్ టెస్ట్ (యాప్ తయారైన తర్వాత రాసిన ${n} కొత్త కేసులు)`,
  blindIntro: (n, m) =>
    `తయారీ సమయంలో చూడని ${n} భారత, అమెరికా మందుల జాబితాలు. Gemini (${m}) బ్రాండ్ పేర్లతో మాత్రమే సమాధానం ఇచ్చింది; కింది ప్రతి సంఖ్య రికార్డ్ చేసిన రన్ నుండే వస్తుంది.`,
  blindControlsNote: (fa, ctrl) => `తప్పుడు హెచ్చరికలు: మూడింటిలోనూ ${ctrl} శుభ్రమైన కంట్రోల్స్‌లో ${fa}.`,
  whyPairTitle: 'గ్రాఫ్ ఒక్కటే తక్కువ స్కోర్ ఎందుకు, జంటగా ఎందుకు మెరుగు',
  whyPairBody:
    'బ్లైండ్ సెట్‌లో ఇంకా మా గ్రాఫ్‌లో లేని బ్రాండ్‌లు ఉన్నాయి కాబట్టి గ్రాఫ్ ఒక్కటే AI కంటే తక్కువ స్కోర్ చేస్తుంది. రెండూ కలిపితే మెరుగు: జాబితాలో లేని బ్రాండ్‌లకు AI సూచన ఇస్తుంది, గ్రాఫ్ క్లిక్ చేసే పాత్‌లు మరియు నిజమైన రోజువారీ మొత్తాలతో రుజువు చూపుతుంది — తాను తనిఖీ చేయలేనిది స్పష్టంగా చెబుతుంది.',
  liveTitle: 'ఈ యాప్‌లోని AI, అవే కేసులపై',
  liveBody:
    'ఈ యాప్‌లోని AI కొత్త మోడల్, మా సొంత సూచనతో. అవే 40 కేసులపై, 25 డిసెంబర్ 2026న ఒకసారి నడిపితే, 39 సరైనవి. దాని ఒక్క తప్పు తప్పుడు హెచ్చరిక: సాధారణంగా కలిపి ఇచ్చే రెండు బీపీ మందుల గురించి. గ్రాఫ్‌కు అక్కడ ఘర్షణ కనిపించదు, కాబట్టి యాప్ దాన్ని “AI మాత్రమే” అని చూపిస్తుంది.',
  ownHeading: (n) => `మా స్వంత సెట్ (తయారీ సమయంలో వాడిన ${n} కేసులు)`,
  ownNote: 'యాప్ తయారీ సమయంలో వాడిన సెట్ కాబట్టి గ్రాఫ్‌కు ఈ బ్రాండ్‌లు ముందే తెలుసు. పారదర్శకత కోసం విడిగా చూపుతున్నాం.',
  ai: 'Gemini మాత్రమే',
  graph: 'గ్రాఫ్ మాత్రమే',
  both: 'AI + గ్రాఫ్ కలిపి',
  falseAlarms: (n, ctrl) => (ctrl !== undefined ? `తప్పుడు హెచ్చరికలు: ${ctrl} కంట్రోల్స్‌లో ${n}` : `తప్పుడు హెచ్చరికలు: ${n}`),
  casesHeading: 'బ్లైండ్ టెస్ట్ నుండి మూడు కేసులు',
  casesLabel: 'బ్లైండ్ టెస్ట్ ఉదాహరణలు',
  caseKindLabels: {
    ai_only: 'AI పట్టింది, గ్రాఫ్ తప్పింది',
    both: 'రెండూ పట్టాయి',
    ai_wrong: 'సాదా AI తప్పు చెప్పింది',
  },
  aiAnswer: 'Gemini మాత్రమే:',
  graphAnswer: 'MedClash గ్రాఫ్:',
  notInGraph: 'తనిఖీ చేయలేకపోయింది (బ్రాండ్ ఇంకా గ్రాఫ్‌లో లేదు)',
  notInGraphHint: 'ఈ బ్రాండ్‌లలో ఒకటి ఇంకా మా గ్రాఫ్‌లో లేదు, కాబట్టి గ్రాఫ్ దీన్ని తనిఖీ చేయలేకపోయింది — ఇక్కడే AI రెండో అభిప్రాయం ఉపయోగపడుతుంది.',
  expected: 'సరైన సమాధానం:',
  clashFound: 'ఘర్షణ కనబడింది',
  noClash: 'ఘర్షణ కనబడలేదు',
  noAnswer: 'సమాధానం లేదు',
  tryCase: 'ఈ జాబితాపై MedClash నడపండి',
  method: 'పద్ధతి, ప్రాంప్ట్, అన్ని రికార్డ్ సమాధానాలు',
};

export const AI_COMPARE_STRINGS: Record<Lang, AiCompareStrings> = { en, hi, te };
