// Plain-language strings for the Why tab summary column, source buttons, recorded AI metadata, and big-shelf focus bar (en / hi / te).
import type { Lang } from '../i18n';

export interface WhyCopyStrings {
  twoMedOneIng: (count: number) => string;
  whyClashHead: string;
  whyIntro: string;
  aiAndGraphAgree: string;
  liveAndGraphAgree: string;
  graphProved: string;
  aiOnlyFlag: string;
  recordedMeta: (model: string, date: string) => string;
  liveMeta: (model: string) => string;
  runLiveBtn: string;
  runningLive: string;
  liveUnavailable: string;
  liveUnavailableNoRec: string;
  needsPharmacistTitle: string;
  needsPharmacistBody: (gapCount: number) => string;
  seeSourceBtn: (label: string) => string;
  seeSourceFor: (subject: string, label: string) => string;
  noClashRight: string;
  noClashRightBody: string;
  focusNote: (title: string) => string;
  showAllPaths: string;
  focusMainPath: string;
}

const EN: WhyCopyStrings = {
  twoMedOneIng: (n) => (n === 2 ? 'Two medicines, one ingredient' : `${n} medicines, one ingredient`),
  whyClashHead: 'How the clash happens',
  whyIntro: 'We ask AI, then check its answer against a medicine graph you can follow yourself.',
  aiAndGraphAgree: 'A recorded AI answer agrees with the graph',
  liveAndGraphAgree: 'Live AI and graph agree',
  graphProved: 'Shown in the medicine graph',
  aiOnlyFlag: 'Flagged by AI — ask a pharmacist',
  recordedMeta: (model, date) => `${model}, recorded ${date}`,
  liveMeta: (model) => `Live · ${model}`,
  runLiveBtn: 'Run live',
  runningLive: 'Running live…',
  liveUnavailable: 'Live AI is unavailable right now — showing the recorded answer.',
  liveUnavailableNoRec: 'Live AI is unavailable right now — showing the graph proof.',
  needsPharmacistTitle: 'Some pairs need a pharmacist',
  needsPharmacistBody: (n) =>
    n > 0
      ? `${n} ${n === 1 ? 'pair does' : 'pairs do'} not have enough data in our graph — ask a pharmacist.`
      : "We list every pair we don't have enough data for.",
  seeSourceBtn: (label) => (label ? `See the ${label}` : 'See the FDA source'),
  seeSourceFor: (subject, label) => (subject ? `See the ${label} for ${subject}` : label ? `See the ${label}` : 'See the FDA source'),
  noClashRight: 'No clash found in our graph',
  noClashRightBody: 'Our graph does not cover every pair — always confirm with a pharmacist or doctor.',
  focusNote: (title) => `Showing: ${title}`,
  showAllPaths: 'Show all clashes',
  focusMainPath: 'Focus main clash',
};

const HI: WhyCopyStrings = {
  twoMedOneIng: (n) => (n === 2 ? 'दो दवाइयाँ, एक ही घटक' : `${n} दवाइयाँ, एक ही घटक`),
  whyClashHead: 'ये दवाइयाँ क्यों टकराती हैं',
  whyIntro: 'हम AI से पूछते हैं, फिर उसके जवाब की जाँच एक ऐसे दवा-ग्राफ़ से करते हैं जिसे आप खुद देख सकते हैं।',
  aiAndGraphAgree: 'एक रिकॉर्ड किया गया AI उत्तर ग्राफ़ से सहमत है',
  liveAndGraphAgree: 'लाइव AI और ग्राफ़ सहमत हैं',
  graphProved: 'दवा-ग्राफ़ में मिला',
  aiOnlyFlag: 'AI ने बताया — फार्मासिस्ट से पूछें',
  recordedMeta: (model, date) => `${model}, ${date} को रिकॉर्ड`,
  liveMeta: (model) => `लाइव · ${model}`,
  runLiveBtn: 'लाइव जाँचें',
  runningLive: 'लाइव जाँच हो रही है…',
  liveUnavailable: 'लाइव AI अभी उपलब्ध नहीं है — रिकॉर्ड किया गया उत्तर दिखाया जा रहा है।',
  liveUnavailableNoRec: 'लाइव AI अभी उपलब्ध नहीं है — ग्राफ़ का प्रमाण दिखाया जा रहा है।',
  needsPharmacistTitle: 'कुछ जोड़ियों के लिए फार्मासिस्ट से पूछें',
  needsPharmacistBody: (n) =>
    n > 0
      ? `${n} जोड़ियों के लिए हमारे ग्राफ़ में पूरा डेटा नहीं है — फार्मासिस्ट से पूछें।`
      : 'जिन जोड़ियों का पूरा डेटा हमारे पास नहीं है, हम उनकी सूची दिखाते हैं।',
  seeSourceBtn: (label) => (label ? `${label} स्रोत देखें` : 'लेबल स्रोत देखें'),
  seeSourceFor: (subject, label) =>
    subject ? `${subject} के लिए ${label} देखें` : label ? `${label} स्रोत देखें` : 'लेबल स्रोत देखें',
  noClashRight: 'हमारे ग्राफ़ में कोई टकराव नहीं मिला',
  noClashRightBody: 'हमारा डेटा हर जोड़ी को नहीं कवर करता — हमेशा फार्मासिस्ट या डॉक्टर से पक्का करें।',
  focusNote: (title) => `दिखाया जा रहा है: ${title}`,
  showAllPaths: 'सभी टकराव दिखाएँ',
  focusMainPath: 'मुख्य टकराव देखें',
};

const TE: WhyCopyStrings = {
  twoMedOneIng: (n) => (n === 2 ? 'రెండు మందులు, ఒకే పదార్థం' : `${n} మందులు, ఒకే పదార్థం`),
  whyClashHead: 'ఈ మందులు ఎందుకు ఘర్షణ పడతాయి',
  whyIntro: 'మేము AI ని అడిగి, దాని సమాధానాన్ని మీరే అనుసరించగలిగే మందుల గ్రాఫ్‌తో తనిఖీ చేస్తాం.',
  aiAndGraphAgree: 'రికార్డ్ చేసిన AI సమాధానం గ్రాఫ్‌తో ఏకీభవిస్తుంది',
  liveAndGraphAgree: 'లైవ్ AI, గ్రాఫ్ ఏకీభవిస్తున్నాయి',
  graphProved: 'మందుల గ్రాఫ్‌లో కనిపించింది',
  aiOnlyFlag: 'AI సూచించింది — ఫార్మసిస్ట్‌ను అడగండి',
  recordedMeta: (model, date) => `${model}, ${date} న రికార్డ్`,
  liveMeta: (model) => `లైవ్ · ${model}`,
  runLiveBtn: 'లైవ్ తనిఖీ',
  runningLive: 'లైవ్ తనిఖీ జరుగుతోంది…',
  liveUnavailable: 'లైవ్ AI ఇప్పుడు అందుబాటులో లేదు — రికార్డ్ చేసిన సమాధానం చూపుతున్నాం.',
  liveUnavailableNoRec: 'లైవ్ AI ఇప్పుడు అందుబాటులో లేదు — గ్రాఫ్ ఆధారం చూపుతున్నాం.',
  needsPharmacistTitle: 'కొన్ని జతలకు ఫార్మసిస్ట్ అవసరం',
  needsPharmacistBody: (n) =>
    n > 0
      ? `${n} జతలకు మా గ్రాఫ్‌లో తగినంత డేటా లేదు — ఫార్మసిస్ట్‌ను అడగండి.`
      : 'మా వద్ద తగినంత డేటా లేని ప్రతి జతను మేము స్పష్టంగా చూపుతాం.',
  seeSourceBtn: (label) => (label ? `${label} ఆధారం చూడండి` : 'లేబుల్ ఆధారం చూడండి'),
  seeSourceFor: (subject, label) =>
    subject ? `${subject} కోసం ${label} చూడండి` : label ? `${label} ఆధారం చూడండి` : 'లేబుల్ ఆధారం చూడండి',
  noClashRight: 'మా గ్రాఫ్‌లో ఘర్షణ కనబడలేదు',
  noClashRightBody: 'మా డేటా ప్రతి జతను కవర్ చేయదు — ఎప్పుడూ ఫార్మసిస్ట్ లేదా డాక్టర్‌తో నిర్ధారించుకోండి.',
  focusNote: (title) => `చూపుతున్నది: ${title}`,
  showAllPaths: 'అన్ని ఘర్షణలు చూపండి',
  focusMainPath: 'ప్రధాన ఘర్షణ చూడండి',
};

export const WHY_COPY_STRINGS: Record<Lang, WhyCopyStrings> = { en: EN, hi: HI, te: TE };
